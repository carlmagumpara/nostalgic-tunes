import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGoogleDriveProvider } from '../src/providers/google-drive.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const makeProvider = (responses, { refreshed = 'fresh-token' } = {}) => {
  const calls = [];
  const queue = [...responses];

  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), headers: init.headers || {} });
    const next = queue.shift();
    if (!next) throw new Error(`Unexpected request: ${url}`);
    return typeof next === 'function' ? next() : next;
  };

  const provider = createGoogleDriveProvider({
    getAccessToken: async () => 'token-1',
    refreshAccessToken: async () => refreshed,
    fetchImpl,
  });

  return { provider, calls };
};

test('lists every page of folder contents with the bearer token', async () => {
  const { provider, calls } = makeProvider([
    json({ files: [{ id: 'a', name: 'one.mp3' }], nextPageToken: 'next' }),
    json({ files: [{ id: 'b', name: 'two.flac' }] }),
  ]);

  const files = await provider.listChildren('root');

  assert.deepEqual(files.map(file => file.id), ['a', 'b']);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.ok(calls[1].url.includes('pageToken=next'));
  assert.ok(decodeURIComponent(calls[0].url.replace(/\+/g, ' ')).includes("'root' in parents and trashed = false"));
});

test('retries once with a refreshed token after a 401', async () => {
  const { provider, calls } = makeProvider([
    json({ error: { status: 'UNAUTHENTICATED' } }, 401),
    json({ files: [] }),
  ]);

  await provider.listChildren('root');

  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.equal(calls[1].headers.Authorization, 'Bearer fresh-token');
});

test('maps Drive errors to user-facing codes', async () => {
  const cases = [
    [json({}, 404), 'not-found'],
    [json({ error: { errors: [{ reason: 'userRateLimitExceeded' }] } }, 403), 'quota'],
    [json({ error: { errors: [{ reason: 'insufficientPermissions' }] } }, 403), 'forbidden'],
    [json({}, 500), 'unavailable'],
    [json({}, 400), 'bad-request'],
  ];

  for (const [response, code] of cases) {
    const { provider } = makeProvider([response]);
    await assert.rejects(provider.getFileMetadata('x'), error => {
      assert.equal(error.code, code);
      return true;
    });
  }
});

test('reports network failures without leaking the raw error', async () => {
  const { provider } = makeProvider([() => { throw new TypeError('Failed to fetch'); }]);

  await assert.rejects(provider.listChildren('root'), error => {
    assert.equal(error.code, 'network');
    return true;
  });
});

test('reads only the first chunk of a file for tags and artwork', async () => {
  const body = new Uint8Array(3 * 1024 * 1024);
  const { provider, calls } = makeProvider([
    () => new Response(body, { status: 206 }),
  ]);

  const header = await provider.readHeader('file-9');

  assert.equal(header.size, 2 * 1024 * 1024);
  assert.equal(calls[0].headers.Range, 'bytes=0-2097151');
  assert.ok(calls[0].url.endsWith('/files/file-9?alt=media'));
});

test('playback source is an in-memory object URL of the full file', async () => {
  const { provider } = makeProvider([
    () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
  ]);

  const url = await provider.getPlaybackSource('file-7');

  assert.match(url, /^blob:/);
  URL.revokeObjectURL(url);
});

test('search returns only audio files', async () => {
  const { provider } = makeProvider([
    json({
      files: [
        { id: '1', name: 'song.wav', mimeType: 'audio/wav' },
        { id: '2', name: 'notes.txt', mimeType: 'text/plain' },
      ],
    }),
  ]);

  const files = await provider.searchFiles('song');

  assert.deepEqual(files.map(file => file.id), ['1']);
});

test('listing requests only standard fields and no orderBy', async () => {
  const { provider, calls } = makeProvider([json({ files: [] })]);

  await provider.listChildren('root');

  const params = new URL(calls[0].url).searchParams;
  assert.equal(params.get('fields'), 'nextPageToken,files(id,name,mimeType,size,modifiedTime)');
  assert.equal(params.has('orderBy'), false);
  assert.equal(params.get('pageSize'), '200');
});

test('single-file metadata requests Drive audio tags', async () => {
  const { provider, calls } = makeProvider([json({ id: 'f1' })]);

  await provider.getFileMetadata('f1');

  const params = new URL(calls[0].url).searchParams;
  assert.ok(params.get('fields').includes('audioMediaMetadata(durationMillis,title,artist,album,genre,year)'));
});

test('bad requests surface the message Google returns', async () => {
  const { provider } = makeProvider([
    json({ error: { code: 400, message: "Invalid Value", errors: [{ reason: 'invalid' }] } }, 400),
  ]);

  await assert.rejects(provider.listChildren('root'), error => {
    assert.equal(error.code, 'bad-request');
    assert.match(error.message, /Invalid Value/);
    return true;
  });
});
