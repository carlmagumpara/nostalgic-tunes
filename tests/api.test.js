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
