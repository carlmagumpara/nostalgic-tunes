import { del, get, put } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';
import { metric } from '@vercel/functions';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ApiError } from './errors.js';
import {
  audioPrefixFor,
  clearSessionCookie,
  coverPrefixFor,
  createSession,
  hasAccessToTrack,
  readSession,
  requireSession,
  sessionCookie,
  sessionUser,
} from './auth.js';

/**
 * Shared API implementation used by the Vercel Functions (api/*.js)
 * and the Vite development middleware (server/vite-plugin.js).
 *
 * The read/write token is only ever read on the server. Nothing in the client
 * bundle has access to it.
 */

const MANIFEST_PATH = 'library/tracks.json';

const AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/x-m4a',
  'audio/mp4',
  'audio/x-mp4',
  // Browsers commonly report .mp4 files as video/mp4, even audio-only ones.
  'video/mp4',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/ogg',
]);

const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_AUDIO_SIZE = 5 * 1024 * 1024 * 1024;
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

/** Total storage each user may consume across their library: 5 GB. */
export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024;

/** Bytes a track contributes to its owner's storage total. */
const trackStorageBytes = track => {
  const size = Number(track?.fileSize);
  return Number.isFinite(size) && size > 0 ? size : 0;
};

/**
 * Storage a user would consume after adding `incoming` (and replacing
 * same-id entries). Only the caller's own tracks count; replaced entries
 * no longer do.
 */
export const storageUsedBytesAfter = (existing, incoming, session) => {
  const incomingIds = new Set((incoming || []).map(track => track?.id));
  const ownedRetained = (existing || []).filter(
    track => hasAccessToTrack(track, session) && !incomingIds.has(track?.id)
  );

  return (
    ownedRetained.reduce((total, track) => total + trackStorageBytes(track), 0) +
    (incoming || []).reduce((total, track) => total + trackStorageBytes(track), 0)
  );
};

const TRACK_FIELDS = [
  'id',
  'title',
  'album',
  'artist',
  'genre',
  'lyrics',
  'year',
  'duration',
  'picture',
  'picturePath',
  'artUrl',
  'fileUrl',
  'audioPath',
  'streamUrl',
  'remoteFileUrl',
  'remotePictureUrl',
  'fileName',
  'fileSize',
  'mimeType',
  'created_at',
  'updated_at',
  'owner',
  'ownerKey',
];

const ok = (data, headers = {}) => ({ status: 200, data, headers });
const fail = (status, error, headers = {}) => ({ status, data: { error }, headers });

 
let auth0Jwks;
const getAuth0Jwks = domain => {
  if (!auth0Jwks) {
    auth0Jwks = createRemoteJWKSet(new URL(`https://${domain}/.well-known/jwks.json`));
  }
  return auth0Jwks;
};

/**
 * Server-side OAuth authorization-code + PKCE exchange. The browser never
 * sees `AUTH0_CLIENT_SECRET`; it is attached here, on the server. Works
 * regardless of the Auth0 application type. The returned `id_token` is
 * verified (signature via JWKS, issuer, audience, RS256) before we trust it.
 */
const exchangeAuth0Code = async ({ code, codeVerifier, redirectUri } = {}) => {
  const domain = process.env.AUTH0_DOMAIN;
  const clientId = process.env.AUTH0_CLIENT_ID;
  const clientSecret = process.env.AUTH0_CLIENT_SECRET;

  if (!domain || !clientId) throw new ApiError('Auth0 is not configured on the server', 500);
  if (!code || !codeVerifier || !redirectUri) throw new ApiError('Missing authorization code', 400);

  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code,
    code_verifier: codeVerifier,
  });
  if (clientSecret) params.set('client_secret', clientSecret); // server-only

  let tokenRes;
  try {
    tokenRes = await fetch(`https://${domain}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: params.toString(),
    });
  } catch (err) {
    throw new ApiError(`Could not reach Auth0 token endpoint: ${err?.message || 'network error'}`, 502);
  }

  const tokens = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok) {
    throw new ApiError(tokens.error_description || tokens.error || 'Unauthorized', 401);
  }
  if (!tokens.id_token) throw new ApiError('Auth0 did not return an id_token', 401);

  let payload;
  try {
    const verified = await jwtVerify(tokens.id_token, getAuth0Jwks(domain), {
      issuer: `https://${domain}/`,
      audience: clientId,
      algorithms: ['RS256'],
    });
    payload = verified.payload;
  } catch (err) {
    throw new ApiError(`Invalid id_token: ${err?.message || 'verification failed'}`, 401);
  }

  if (!payload.sub) throw new ApiError('id_token is missing a subject', 401);

  const user = {
    sub: payload.sub,
    name: payload.name || payload.nickname || null,
    nickname: payload.nickname || null,
    email: payload.email || null,
    emailVerified: payload.email_verified === true,
    picture: payload.picture || null,
  };

  return { user };
};

/** Public stores serve direct URLs; private stores must be streamed by us. */
const getBlobAccess = () => {
  const configured = (process.env.BLOB_ACCESS || '').toLowerCase();
  return configured === 'public' ? 'public' : 'private';
};

/**
 * Non-secret Auth0 settings for the SPA. The domain and client ID are sent to
 * the browser anyway (OAuth + PKCE); secrets (AUTH0_CLIENT_SECRET, AUTH0_SECRET)
 * stay on the server and are never returned here. Returns null when Auth0
 * isn't configured so the app can show a clear message instead of half-loading.
 */
const getAuth0PublicConfig = () => {
  const domain = process.env.AUTH0_DOMAIN || '';
  const clientId = process.env.AUTH0_CLIENT_ID || '';

  if (!domain || !clientId) return null;

  return { domain, clientId };
};

const streamUrlFor = pathname =>
  pathname ? `/api/stream?path=${encodeURIComponent(pathname)}` : undefined;

const pathnameFromUrl = (url = '') => {
  try {
    return decodeURIComponent(new URL(url, 'http://localhost').pathname).replace(/^\//, '');
  } catch {
    return null;
  }
};

const sanitizeTrack = (track = {}) => {
  const clean = {};

  TRACK_FIELDS.forEach(field => {
    if (track[field] !== undefined && track[field] !== null) {
      clean[field] = track[field];
    }
  });

  return clean;
};

/** Adds proxy URLs so metadata from older uploads also works with private stores. */
const withStreamUrls = track => sanitizeTrack({
  ...track,
  streamUrl: track.streamUrl || streamUrlFor(track.audioPath || pathnameFromUrl(track.fileUrl)),
  artUrl: track.artUrl || streamUrlFor(track.picturePath || pathnameFromUrl(track.picture)),
});

const readManifest = async (token, access) => {
  const result = await get(MANIFEST_PATH, {
    access,
    token,
    useCache: false,
  });

  if (!result || result.statusCode !== 200) return [];

  const text = await new Response(result.stream).text();

  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed.map(withStreamUrls) : [];
  } catch {
    return [];
  }
};

const writeManifest = (tracks, token, access) =>
  put(
    MANIFEST_PATH,
    JSON.stringify(tracks.map(sanitizeTrack)),
    {
      access,
      token,
      contentType: 'application/json',
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    }
  );

const deleteBlobs = (track, token) => {
  const urls = [
    track.audioPath || pathnameFromUrl(track.remoteFileUrl || track.fileUrl),
    track.picturePath || pathnameFromUrl(track.remotePictureUrl || track.picture),
  ].filter(Boolean);

  if (!urls.length) return Promise.resolve();

  return del(urls, { token });
};

const callbackUrlFor = request => {
  try {
    const headers = request.headers;
    const host = headers.get('x-forwarded-host') || headers.get('host') || 'localhost:5173';
    const protocol = headers.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
    return new URL('/api/upload', `${protocol}://${host}`).toString();
  } catch {
    return undefined;
  }
};

const validateUpload = (pathname, clientPayload, session) => {
  const audioPrefix = audioPrefixFor(session);
  const coverPrefix = coverPrefixFor(session);
  const isAudio = pathname.startsWith(audioPrefix);
  const isCover = pathname.startsWith(coverPrefix);

  if (!isAudio && !isCover) {
    throw new ApiError('Uploads must be stored in your own musics/ or covers/ folder');
  }

  let payload = {};

  try {
    payload = clientPayload ? JSON.parse(clientPayload) : {};
  } catch {
    throw new ApiError('Invalid upload payload');
  }

  const contentType = payload.contentType;
  const size = Number(payload.size);
  const allowedTypes = isAudio ? AUDIO_TYPES : IMAGE_TYPES;
  const maxSize = isAudio ? MAX_AUDIO_SIZE : MAX_IMAGE_SIZE;

  if (!allowedTypes.has(contentType)) {
    throw new ApiError(`Unsupported file type: ${contentType || 'unknown'}`);
  }

  if (!Number.isFinite(size) || size <= 0 || size > maxSize) {
    throw new ApiError('File size is invalid or too large');
  }

  return { contentType, size, isAudio };
};

const handleUploadRequest = async ({ body, request, token, session }) => {
  // Vercel Blob sends a signed webhook after a client upload finishes.
  if (body?.type === 'blob.upload-completed') {
    return handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async () => ({}),
      onUploadCompleted: async () => {},
    });
  }

  const payload = body?.payload;
  const pathname = payload?.pathname;

  if (body?.type !== 'blob.generate-client-token' || typeof pathname !== 'string') {
    throw new ApiError('Invalid upload request');
  }

  if (!session) throw new ApiError('Sign in to upload files', 401);

  const { size, isAudio } = validateUpload(pathname, payload.clientPayload, session);

  return handleUpload({
    body,
    request,
    token,
    onBeforeGenerateToken: async () => ({
      // Vercel Blob derives the upload's content type from the pathname
      // extension (e.g. `.m4a` -> `audio/mp4`), which often differs from the
      // browser-reported file.type we validated (e.g. `audio/x-m4a`). Tokens
      // scoped to just the reported type then fail with "Content type
      // mismatch". Allow every supported type for this pathname prefix so the
      // extension-derived type and the reported type can never conflict.
      allowedContentTypes: [...(isAudio ? AUDIO_TYPES : IMAGE_TYPES)],
      maximumSizeInBytes: size,
      // Retries and repeated uploads must never collide on a fixed pathname.
      addRandomSuffix: true,
      callbackUrl: callbackUrlFor(request),
      tokenPayload: payload.clientPayload,
    }),
    onUploadCompleted: async () => {},
  });
};

const createTracks = async (body, token, access, session) => {
  const incoming = Array.isArray(body?.tracks) ? body.tracks : null;

  if (!incoming?.length) {
    return fail(400, 'No tracks were provided');
  }

  for (const track of incoming) {
    if (!track?.fileUrl || !track?.title || !track?.id) {
      return fail(400, 'Each track needs an id, title and fileUrl');
    }
  }

  const audioPrefix = audioPrefixFor(session);
  const coverPrefix = coverPrefixFor(session);

  // Blobs referenced by a track must live in the caller's own namespace.
  for (const track of incoming) {
    const audioPath = track.audioPath || pathnameFromUrl(track.fileUrl);
    const coverPath = track.picturePath || pathnameFromUrl(track.picture);

    if (!audioPath || !audioPath.startsWith(audioPrefix)) {
      return fail(403, 'This audio file is not in your library');
    }
    if (coverPath && !coverPath.startsWith(coverPrefix)) {
      return fail(403, 'This cover image is not in your library');
    }
  }

  const now = Date.now();
  const tracks = incoming.map(track => withStreamUrls({
    ...track,
    owner: session.sub,
    ownerKey: session.ownerKey,
    remoteFileUrl: track.remoteFileUrl || track.fileUrl,
    remotePictureUrl: track.remotePictureUrl || track.picture,
    created_at: track.created_at ?? now,
    updated_at: now,
  }));

  const existing = await readManifest(token, access);
  const incomingIds = new Set(tracks.map(track => track.id));

  // A track id can never move between users.
  const foreign = existing.filter(track => incomingIds.has(track.id) && !hasAccessToTrack(track, session));
  if (foreign.length) return fail(403, 'One of these tracks belongs to another user');

  // Superseded entries must also be the caller's own.
  const superseded = existing.filter(track => incomingIds.has(track.id) && hasAccessToTrack(track, session));
  const remaining = existing.filter(track => !incomingIds.has(track.id));

  // Per-user storage quota: 5 GB total across the caller's library.
  if (storageUsedBytesAfter(existing, tracks, session) > STORAGE_LIMIT_BYTES) {
    return fail(413, 'Storage limit exceeded: 5 GB per user');
  }

  await writeManifest([...remaining, ...tracks], token, access);

  if (superseded.length) {
    await Promise.all(superseded.map(track => deleteBlobs(track, token).catch(() => {})));
  }

  return ok({ tracks });
};

const removeTrack = async (id, token, access, session) => {
  const tracks = await readManifest(token, access);
  const track = tracks.find(item => item.id === id);

  if (!track) return fail(404, 'Track not found');
  if (!hasAccessToTrack(track, session)) return fail(403, 'You do not have access to this track');

  await deleteBlobs(track, token);
  await writeManifest(
    tracks.filter(item => item.id !== id),
    token,
    access
  );

  return ok({ ok: true });
};

/** Slices a ReadableStream so audio <audio> elements can seek via Range requests. */
const sliceStream = (stream, start, end) => {
  const reader = stream.getReader();
  let position = 0;

  return new ReadableStream({
    async pull(controller) {
      while (position <= end) {
        const { done, value } = await reader.read();
        if (done) break;

        const from = Math.max(start - position, 0);
        const to = Math.min(end - position + 1, value.length);
        if (to > from) controller.enqueue(value.subarray(from, to));

        position += value.length;
      }

      controller.close();
      reader.releaseLock();
    },
    cancel(reason) {
      reader.cancel(reason);
      reader.releaseLock();
    },
  });
};

const streamBlob = async ({ query, request, token, access, session }) => {
  const pathname = query.get('path');

  if (!pathname || (pathname.startsWith('..') || pathname.includes('\0'))) {
    return fail(400, 'A valid blob path is required');
  }

  // Paths are namespaced per user; only serve files in your own folder.
  const allowedPrefixes = [audioPrefixFor(session), coverPrefixFor(session)];
  if (!allowedPrefixes.some(prefix => pathname.startsWith(prefix))) {
    return fail(403, 'You do not have access to this file');
  }

  // ...and only if it belongs to a track in your owned library.
  const tracks = await readManifest(token, access);
  const owned = tracks.some(track =>
    hasAccessToTrack(track, session) &&
    [track.audioPath, track.picturePath, pathnameFromUrl(track.remoteFileUrl || track.fileUrl), pathnameFromUrl(track.remotePictureUrl || track.picture)]
      .filter(Boolean)
      .includes(pathname)
  );
  if (!owned) return fail(403, 'You do not have access to this file');

  const result = await get(pathname, { access, token });

  if (!result || result.statusCode !== 200) {
    return fail(404, 'File not found');
  }

  // Public blobs can be served directly by Blob's CDN (supports Range natively).
  if (access === 'public' && result.blob?.url) {
    return {
      status: 302,
      headers: { Location: result.blob.url, 'Cache-Control': 'no-store' },
    };
  }

  const size = result.blob?.size || 0;
  const rangeHeader = request?.headers?.get('range');
  let start = 0;
  let end = size - 1;

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());

    if (!match) {
      return fail(416, 'Invalid Range header', { 'Content-Range': `bytes */${size}` });
    }

    if (match[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(Number(match[2]), size - 1);
    } else if (match[2]) {
      start = Math.max(0, size - Number(match[2]));
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
      return fail(416, 'Range not satisfiable', { 'Content-Range': `bytes */${size}` });
    }
  }

  const headers = {
    'Content-Type': result.blob?.contentType || 'application/octet-stream',
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
  };

  if (rangeHeader) {
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }

  return {
    status: rangeHeader ? 206 : 200,
    headers,
    stream: sliceStream(result.stream, start, end),
  };
};

/**
 * @param {object} options
 * @param {string} options.method      HTTP method
 * @param {string} options.url         Full request path, e.g. /api/tracks
 * @param {object} options.body        Parsed JSON body (or null)
 * @param {Request} options.request    Web Request, used by handleUpload and Range
 * @param {string} options.token       BLOB_READ_WRITE_TOKEN value
 */
const handleApiRequestInner = async ({ method = 'GET', url = '/', body = null, request, token }) => {
  let pathname = url;
  let query = new URL(url, 'http://localhost').searchParams;

  try {
    const parsed = new URL(url, 'http://localhost');
    pathname = parsed.pathname;
    query = parsed.searchParams;
  } catch {
    // Keep the raw path when a relative URL cannot be parsed.
  }

  if (pathname === '/api/config' && method === 'GET') {
    return ok({ access: getBlobAccess(), auth0: getAuth0PublicConfig() });
  }

  // OAuth authorization-code + PKCE exchange. Server-side; does not need Blob.
  if (pathname === '/api/auth-token' && method === 'POST') {
    try {
      const { user } = await exchangeAuth0Code(body || {});
      const session = await createSession(user);
      const publicUser = { ...user, ownerKey: session.payload.ownerKey };
      return ok(
        { user: publicUser },
        { 'Set-Cookie': sessionCookie(session.token, request, session.maxAge) }
      );
    } catch (error) {
      return fail(error instanceof ApiError ? error.status : 500, error?.message || 'Unexpected server error');
    }
  }

  if (pathname === '/api/logout' && method === 'POST') {
    return { status: 200, data: { ok: true }, headers: { 'Set-Cookie': clearSessionCookie(request) } };
  }

  if (pathname === '/api/me' && method === 'GET') {
    const session = await readSession(request);
    return session ? ok({ user: sessionUser(session) }) : fail(401, 'Sign in to continue');
  }

  if (!token) {
    return fail(500, 'BLOB_READ_WRITE_TOKEN is not configured on the server');
  }

  const access = getBlobAccess();
  const match = pathname.match(/^\/api\/tracks\/([^/]+)\/?$/);

  try {
    // Blob's upload-completed webhook is signed by Vercel Blob, not a user.
    const isBlobCallback =
      pathname === '/api/upload' && method === 'POST' && body?.type === 'blob.upload-completed';

    // Every data route is per-user; identity is verified server-side.
    const session = isBlobCallback ? null : await requireSession(request);

    if (pathname === '/api/upload' && method === 'POST') {
      return ok(await handleUploadRequest({ body, request, token, session }));
    }

    if (pathname === '/api/tracks' && method === 'GET') {
      const tracks = await readManifest(token, access);
      return ok({ tracks: tracks.filter(track => hasAccessToTrack(track, session)) });
    }

    if (pathname === '/api/tracks' && method === 'POST') {
      return await createTracks(body, token, access, session);
    }

    if (method === 'DELETE' && (match || pathname === '/api/tracks')) {
      const id = match ? decodeURIComponent(match[1]) : query.get('id');
      if (!id) return fail(400, 'A track id is required');
      return await removeTrack(id, token, access, session);
    }

    if (pathname === '/api/stream' && method === 'GET') {
      return await streamBlob({ query, request, token, access, session });
    }

    return fail(404, 'Not found');
  } catch (error) {
    if (!(error instanceof ApiError)) {
      console.error('[blob-api]', error);
    }
    return fail(error instanceof ApiError ? error.status : 500, error?.message || 'Unexpected server error');
  }
};

/** Low-cardinality route tag for Custom Metrics (never ids/queries). */
const routeTag = (method, url) => {
  let pathname = '/';
  try {
    pathname = new URL(url, 'http://localhost').pathname;
  } catch {
    // keep '/'
  }
  const route = pathname
    .replace(/\/api\/tracks\/[^/]+/, '/api/tracks/:id')
    .replace(/\/api\/stream/, '/api/stream');
  return `${(method || 'GET').toUpperCase()} ${route}`;
};

/**
 * Vercel Function entry: times the shared handler and emits Custom Metrics
 * (`api.request`, `api.duration_ms`). `metric()` is a no-op outside Vercel.
 */
export const handleApiRequest = async options => {
  const startedAt = performance.now();
  const route = routeTag(options?.method, options?.url ?? '/');

  try {
    const result = await handleApiRequestInner(options);
    const outcome = result && result.status < 400 ? 'success' : 'error';
    metric('api.request', 1, { outcome, route });
    metric('api.duration_ms', performance.now() - startedAt, { outcome, route });
    return result;
  } catch (error) {
    metric('api.request', 1, { outcome: 'error', route });
    metric('api.duration_ms', performance.now() - startedAt, { outcome: 'error', route });
    throw error;
  }
};

