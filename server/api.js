import { del, get, put } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';

/**
 * Shared API implementation used by both the Vercel Function (api/blob.js)
 * and the Vite development middleware (server/vite-plugin.js).
 *
 * The read/write token is only ever read on the server. Nothing in the client
 * bundle has access to it.
 */

const MANIFEST_PATH = 'library/tracks.json';
const AUDIO_PREFIX = 'musics/';
const COVER_PREFIX = 'covers/';

const AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/x-m4a',
  'audio/mp4',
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

const MAX_AUDIO_SIZE = 100 * 1024 * 1024;
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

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
  'fileUrl',
  'audioPath',
  'fileName',
  'fileSize',
  'mimeType',
  'created_at',
  'updated_at',
];

const ok = data => ({ status: 200, data });
const fail = (status, error) => ({ status, data: { error } });

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const pathnameFromUrl = (url = '') => {
  try {
    return decodeURIComponent(new URL(url).pathname).replace(/^\//, '');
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

const readManifest = async token => {
  const result = await get(MANIFEST_PATH, {
    access: 'public',
    token,
    useCache: false,
  });

  if (!result || result.statusCode !== 200) return [];

  const text = await new Response(result.stream).text();

  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed.map(sanitizeTrack) : [];
  } catch {
    return [];
  }
};

const writeManifest = (tracks, token) =>
  put(
    MANIFEST_PATH,
    JSON.stringify(tracks.map(sanitizeTrack)),
    {
      access: 'public',
      token,
      contentType: 'application/json',
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    }
  );

const deleteBlobs = (track, token) => {
  const urls = [
    track.audioPath || pathnameFromUrl(track.fileUrl),
    track.picturePath || pathnameFromUrl(track.picture),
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

const validateUpload = (pathname, clientPayload) => {
  const isAudio = pathname.startsWith(AUDIO_PREFIX);
  const isCover = pathname.startsWith(COVER_PREFIX);

  if (!isAudio && !isCover) {
    throw new ApiError('Uploads must be stored under musics/ or covers/');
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

  return { contentType, size, maxSize };
};

const handleUploadRequest = async ({ body, request, token }) => {
  // Vercel Blob sends a signed webhook after a client upload finishes.
  // The callback verifies the signature itself; we do not need to persist
  // anything there because metadata is written by POST /api/tracks.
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

  const { contentType, size } = validateUpload(pathname, payload.clientPayload);

  return handleUpload({
    body,
    request,
    token,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: [contentType],
      maximumSizeInBytes: size,
      addRandomSuffix: false,
      callbackUrl: callbackUrlFor(request),
      tokenPayload: payload.clientPayload,
    }),
    onUploadCompleted: async () => {
      // Metadata is written by POST /api/tracks once the uploads finish.
    },
  });
};

const createTracks = async (body, token) => {
  const incoming = Array.isArray(body?.tracks) ? body.tracks : null;

  if (!incoming?.length) {
    return fail(400, 'No tracks were provided');
  }

  for (const track of incoming) {
    if (!track?.fileUrl || !track?.title || !track?.id) {
      return fail(400, 'Each track needs an id, title and fileUrl');
    }
  }

  const now = Date.now();
  const tracks = incoming.map(track =>
    sanitizeTrack({
      ...track,
      created_at: track.created_at ?? now,
      updated_at: now,
    })
  );

  const existing = await readManifest(token);
  const ids = new Set(existing.map(track => track.id));
  const unique = tracks.filter(track => {
    if (ids.has(track.id)) return false;
    ids.add(track.id);
    return true;
  });

  await writeManifest([...existing, ...unique], token);

  return ok({ tracks: unique });
};

const removeTrack = async (id, token) => {
  const tracks = await readManifest(token);
  const track = tracks.find(item => item.id === id);

  if (!track) return fail(404, 'Track not found');

  await deleteBlobs(track, token);
  await writeManifest(
    tracks.filter(item => item.id !== id),
    token
  );

  return ok({ ok: true });
};

/**
 * @param {object} options
 * @param {string} options.method      HTTP method
 * @param {string} options.url         Full request path, e.g. /api/tracks
 * @param {object} options.body        Parsed JSON body (or null)
 * @param {Request} options.request    Web Request, used by handleUpload
 * @param {string} options.token       BLOB_READ_WRITE_TOKEN value
 */
export const handleApiRequest = async ({ method = 'GET', url = '/', body = null, request, token }) => {
  if (!token) {
    return fail(500, 'BLOB_READ_WRITE_TOKEN is not configured on the server');
  }

  let pathname = url;

  try {
    pathname = new URL(url, 'http://localhost').pathname;
  } catch {
    // Keep the raw path when a relative URL cannot be parsed.
  }

  const match = pathname.match(/^\/api\/tracks\/([^/]+)\/?$/);

  try {
    if (pathname === '/api/upload' && method === 'POST') {
      return ok(await handleUploadRequest({ body, request, token }));
    }

    if (pathname === '/api/tracks' && method === 'GET') {
      return ok({ tracks: await readManifest(token) });
    }

    if (pathname === '/api/tracks' && method === 'POST') {
      return await createTracks(body, token);
    }

    if (method === 'DELETE' && (match || pathname === '/api/tracks')) {
      const id = match ? decodeURIComponent(match[1]) : new URL(url, 'http://localhost').searchParams.get('id');
      if (!id) return fail(400, 'A track id is required');
      return await removeTrack(id, token);
    }

    return fail(404, 'Not found');
  } catch (error) {
    if (!(error instanceof ApiError)) {
      console.error('[blob-api]', error);
    }
    return fail(error instanceof ApiError ? error.status : 500, error?.message || 'Unexpected server error');
  }
};
