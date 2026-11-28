import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleApiRequest } from '../server/api.js';

const uploadRequest = body => new Request('http://localhost:5173/api/upload', {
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

test('rejects unsupported upload content types', async () => {
  const result = await handleApiRequest({
    ...tokenRequest,
    body: {
      type: 'blob.generate-client-token',
      payload: {
        pathname: 'musics/song.mp3',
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
        pathname: 'musics/song.m4a',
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
    request: new Request('http://localhost:5173/api/stream'),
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
  });

  assert.equal(result.status, 400);
});
