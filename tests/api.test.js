import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleApiRequest } from '../server/api.js';
import { createSession, ownerKeyFor } from '../server/auth.js';

globalThis.process.env.AUTH0_DOMAIN = 'example.auth0.com';
globalThis.process.env.AUTH0_AUDIENCE = 'https://nostalgic-tunes';
globalThis.process.env.SESSION_SECRET = 'test-session-secret-test-session-secret';

const SUB = 'auth0|test-user';
const ownerKey = ownerKeyFor(SUB);
const { token: sessionToken } = await createSession({ sub: SUB });

const sessionHeaders = {
  Cookie: `nt_session=${encodeURIComponent(sessionToken)}`,
};

const authedRequest = (url, options = {}) => new Request(url, {
  ...options,
  headers: {
    ...sessionHeaders,
    ...(options.headers || {}),
  },
});

const uploadRequest = body => authedRequest('http://localhost:5173/api/upload', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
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

test('requires a session for library requests', async () => {
  const result = await handleApiRequest({
    method: 'GET',
    url: '/api/tracks',
    token: 'test-token',
    request: new Request('http://localhost:5173/api/tracks'),
  });

  assert.equal(result.status, 401);
});

test('rejects upload paths outside the allowed prefixes', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: { pathname: 'other/file.mp3', multipart: false, clientPayload: null },
    },
    request: uploadRequest({}),
  });

  assert.equal(result.status, 400);
  assert.match(result.data.error, /musics\/ or covers\//);
});

test('rejects upload paths belonging to another user', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: 'musics/someone-else/file.mp3',
        multipart: false,
        clientPayload: JSON.stringify({ contentType: 'audio/mpeg', size: 1024 }),
      },
    },
    request: uploadRequest({}),
  });

  assert.equal(result.status, 400);
  assert.match(result.data.error, /own musics\/ or covers\//);
});

test('rejects unsupported upload content types', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: `musics/${ownerKey}/song.mp3`,
        multipart: false,
        clientPayload: JSON.stringify({ contentType: 'text/plain', size: 1024 }),
      },
    },
    request: uploadRequest({}),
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
    request: uploadRequest({}),
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: `musics/${ownerKey}/song.m4a`,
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
    request: authedRequest('http://localhost:5173/api/stream'),
    token: 'test-token',
  });

  assert.equal(result.status, 400);
});

test('rejects streams outside the caller owner prefix', async () => {
  const result = await handleApiRequest({
    method: 'GET',
    url: `/api/stream?path=${encodeURIComponent('musics/someone-else/song.mp3')}`,
    request: authedRequest('http://localhost:5173/api/stream'),
    token: 'test-token',
  });

  assert.equal(result.status, 403);
});

test('rejects empty track manifests', async () => {
  const result = await handleApiRequest({
    method: 'POST',
    url: '/api/tracks',
    body: {},
    token: 'test-token',
    request: authedRequest('http://localhost:5173/api/tracks'),
  });

  assert.equal(result.status, 400);
});
