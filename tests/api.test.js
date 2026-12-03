import assert from 'node:assert/strict';
import { test } from 'node:test';
/* global process */
import { handleApiRequest, storageUsedBytesAfter, STORAGE_LIMIT_BYTES } from '../server/api.js';
import { SignJWT } from 'jose';

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';

const SESSION_SECRET = new TextEncoder().encode(process.env.SESSION_SECRET);
const OWNER_KEY = 'owner1';

// Build a valid nt_session cookie (same shape server/auth.js issues).
const sessionCookie = async ({ sub = 'auth0|user1', ownerKey = OWNER_KEY } = {}) => {
  const token = await new SignJWT({ sub, ownerKey, name: '', email: '' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(SESSION_SECRET);
  return `nt_session=${encodeURIComponent(token)}`;
};

const uploadRequest = (body, cookie = '') => new Request('http://localhost:5173/api/upload', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});

const tokenRequest = {
  method: 'POST',
  url: '/api/upload',
  token: 'test-token',
};

const decodeClientToken = token => {
  const jwt = globalThis.Buffer.from(token.split('_').at(-1), 'base64url').toString();
  return JSON.parse(globalThis.Buffer.from(jwt.split('.')[1], 'base64url').toString());
};

test('reports the configured store access mode without a token', async () => {
  const result = await handleApiRequest({
    method: 'GET',
    url: '/api/config',
    token: '',
  });

  assert.equal(result.status, 200);
  assert.equal(result.data.access, 'private');
});

test('requires a Blob token on the server', async () => {
  const result = await handleApiRequest({
    method: 'GET',
    url: '/api/tracks',
    token: '',
  });

  assert.equal(result.status, 500);
});

test('rejects upload paths outside the allowed prefixes', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: { pathname: 'other/file.mp3', multipart: false, clientPayload: null },
    },
    request: uploadRequest({}, await sessionCookie()),
  });

  assert.equal(result.status, 400);
  assert.match(result.data.error, /musics\/ or covers\//);
});

test('rejects unsupported upload content types', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: `musics/${OWNER_KEY}/song.mp3`,
        multipart: false,
        clientPayload: JSON.stringify({ contentType: 'text/plain', size: 1024 }),
      },
    },
    request: uploadRequest({}, await sessionCookie()),
  });

  assert.equal(result.status, 400);
  assert.match(result.data.error, /Unsupported file type/);
});

test('client token allows the content type derived from the file extension', async () => {
  // Browsers often report .m4a files as audio/x-m4a, while Vercel Blob derives
  // audio/mp4 from the pathname extension. The token must allow both.
  const result = await handleApiRequest({
    ...tokenRequest,
    token: 'vercel_blob_rw_testtoken_testsecret',
    request: uploadRequest({}, await sessionCookie()),
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: `musics/${OWNER_KEY}/song.m4a`,
        multipart: false,
        clientPayload: JSON.stringify({ contentType: 'audio/x-m4a', size: 1024 }),
      },
    },
  });

  assert.equal(result.status, 200);
  const token = decodeClientToken(result.data.clientToken);
  assert.ok(token.allowedContentTypes.includes('audio/x-m4a'));
  assert.ok(token.allowedContentTypes.includes('audio/mp4'));
});

test('rejects invalid stream paths', async () => {
  const result = await handleApiRequest({
    method: 'GET',
    url: '/api/stream',
    request: new Request('http://localhost:5173/api/stream', { headers: { cookie: await sessionCookie() } }),
    token: 'test-token',
  });

  assert.equal(result.status, 400);
});

test('rejects empty track manifests', async () => {
  const result = await handleApiRequest({
    method: 'POST',
    url: '/api/tracks',
    body: {},
    token: 'test-token',
    request: new Request('http://localhost:5173/api/tracks', { method: 'POST', headers: { cookie: await sessionCookie() } }),
  });

  assert.equal(result.status, 400);
});

test('protected data routes require a server session', async () => {
  const tracks = await handleApiRequest({
    method: 'GET',
    url: '/api/tracks',
    token: 'test-token',
    request: new Request('http://localhost:5173/api/tracks'),
  });
  assert.equal(tracks.status, 401);

  const upload = await handleApiRequest({
    method: 'POST',
    url: '/api/upload',
    token: 'test-token',
    request: new Request('http://localhost:5173/api/upload', { method: 'POST' }),
    body: { type: 'blob.generate-client-token', payload: { pathname: `musics/${OWNER_KEY}/a.mp3` } },
  });
  assert.equal(upload.status, 401);
});

test('uploads must be in the caller\'s own namespaced folder', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    token: 'test-token',
    request: uploadRequest({}, await sessionCookie()),
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: 'musics/someone-else/song.mp3',
        multipart: false,
        clientPayload: JSON.stringify({ contentType: 'audio/mpeg', size: 1024 }),
      },
    },
  });
  assert.equal(result.status, 400);
});

test('stream refuses paths outside the caller\'s own folder', async () => {
  const cookie = await sessionCookie();
  const result = await handleApiRequest({
    method: 'GET',
    url: `/api/stream?path=${encodeURIComponent('musics/someone-else/song.mp3')}`,
    request: new Request('http://localhost:5173/api/stream', { headers: { cookie } }),
    token: 'test-token',
  });
  assert.equal(result.status, 403);
});

test('/api/me reflects server session; logout clears it', async () => {
  const me = await handleApiRequest({
    method: 'GET',
    url: '/api/me',
    request: new Request('http://localhost:5173/api/me', { headers: { cookie: await sessionCookie() } }),
  });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.sub, 'auth0|user1');
  assert.equal(me.data.user.ownerKey, OWNER_KEY);

  const anon = await handleApiRequest({ method: 'GET', url: '/api/me', request: new Request('http://localhost:5173/api/me') });
  assert.equal(anon.status, 401);

  const logout = await handleApiRequest({
    method: 'POST',
    url: '/api/logout',
    request: new Request('http://localhost:5173/api/logout', { method: 'POST' }),
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers['Set-Cookie'], /nt_session=/);
  assert.match(logout.headers['Set-Cookie'], /Max-Age=0/);
});

test('per-user storage quota counts owned tracks, drops replaced entries, limits to 5 GB', () => {
  const session = { sub: 'auth0|user1', ownerKey: OWNER_KEY };
  const existing = [
    { id: 'a', owner: 'auth0|user1', fileSize: 100 },
    { id: 'b', owner: 'auth0|user1', fileSize: 200 },
    { id: 'c', owner: 'auth0|someone-else', fileSize: 10 ** 9 }, // not the caller's
    { id: 'd', owner: 'auth0|user1' }, // no recorded size -> 0
  ];

  // Replace 'b' (200) with a 50-byte version, add 'e' (10): 100 + 50 + 10
  const incoming = [
    { id: 'b', owner: 'auth0|user1', fileSize: 50 },
    { id: 'e', owner: 'auth0|user1', fileSize: 10 },
  ];

  assert.equal(storageUsedBytesAfter(existing, incoming, session), 160);
  assert.equal(STORAGE_LIMIT_BYTES, 5 * 1024 * 1024 * 1024); // 5 GB per user
  assert.ok(storageUsedBytesAfter(existing, incoming, session) <= STORAGE_LIMIT_BYTES);
});
