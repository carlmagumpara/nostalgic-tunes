import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOneDriveProvider } from '../src/providers/onedrive.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const makeProvider = (responses, { refreshed = 'fresh-token' } = {}) => {
  const calls = [];
  const queue = [...responses];

  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers || {} });
    const next = queue.shift();
    if (!next) throw new Error(`Unexpected request: ${url}`);
    return typeof next === 'function' ? next() : next;
  };

  const provider = createOneDriveProvider({
    getAccessToken: async () => 'token-1',
    refreshAccessToken: async () => refreshed,
    fetchImpl,
  });

  return { provider, calls };
};

const folder = (id, name) => ({ id, name, folder: { childCount: 0 } });
const file = (id, name, size = 100, extra = {}) => ({
  id,
  name,
  size,
  lastModifiedDateTime: '2025-01-02T00:00:00Z',
  file: { mimeType: '' },
  ...extra,
});

test('lists the root and follows the nextLink for more pages', async () => {
  const next = 'https://graph.microsoft.com/v1.0/me/drive/root/children?$skiptoken=abc';
  const { provider, calls } = makeProvider([
    json({ value: [file('a', 'one.mp3')], '@odata.nextLink': next }),
    json({ value: [file('b', 'two.flac')] }),
  ]);

  const files = await provider.listChildren('root');

  assert.deepEqual(files.map(item => item.id), ['a', 'b']);
  assert.match(calls[0].url, /^https:\/\/graph\.microsoft\.com\/v1\.0\/me\/drive\/root\/children\?/);
  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.equal(calls[1].url, next);
});

test('lists a folder by its item id and keeps folders and audio only', async () => {
  const { provider, calls } = makeProvider([
    json({
      value: [
        folder('dir', 'Albums'),
        file('song', 'Song.WAV'),
        file('doc', 'notes.txt'),
      ],
    }),
  ]);

  const files = await provider.listChildren('dir');

  assert.match(calls[0].url, /\/me\/drive\/items\/dir\/children\?/);
  assert.deepEqual(files.map(item => item.name), ['Albums', 'Song.WAV']);
  assert.equal(files[0].mimeType, 'application/vnd.google-apps.folder');
  assert.equal(files[1].mimeType, 'audio/wav');
});

test('uses the file MIME type reported by Graph when present', async () => {
  const { provider } = makeProvider([
    json({ value: [file('x', 'track.bin', 10, { file: { mimeType: 'audio/ogg' } })] }),
  ]);

  const [item] = await provider.listChildren('root');

  assert.equal(item.mimeType, 'audio/ogg');
});

test('retries once with a refreshed token after a 401', async () => {
  const { provider, calls } = makeProvider([
    json({ error: { code: 'InvalidAuthenticationToken', message: 'expired' } }, 401),
    json({ value: [] }),
  ]);

  await provider.listChildren('root');

  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.equal(calls[1].headers.Authorization, 'Bearer fresh-token');
});

test('maps Graph errors to user-facing codes', async () => {
  const cases = [
    [json({}, 404), 'not-found'],
    [json({}, 403), 'forbidden'],
    [json({}, 429), 'quota'],
    [json({}, 500), 'unavailable'],
    [json({ error: { message: 'bad' } }, 400), 'bad-request'],
    [json({}, 418), 'unknown'],
  ];

  for (const [response, code] of cases) {
    const { provider } = makeProvider([response, response]);
    await assert.rejects(provider.getFileMetadata('x'), error => {
      assert.equal(error.code, code);
      return true;
    }, `expected ${code}`);
  }
});

test('reports network failures without leaking the raw error', async () => {
  const { provider } = makeProvider([() => { throw new TypeError('Failed to fetch'); }]);

  await assert.rejects(provider.listChildren('root'), error => {
    assert.equal(error.code, 'network');
    return true;
  });
});

test('search escapes single quotes and keeps audio only', async () => {
  const { provider, calls } = makeProvider([
    json({
      value: [
        file('1', 'song.mp3'),
        file('2', 'notes.txt'),
        folder('3', 'Song folder'),
      ],
    }),
  ]);

  const files = await provider.searchFiles(" it's ");

  assert.equal(files.map(item => item.id).join(), '1');
  assert.match(calls[0].url, /\/me\/drive\/root\/search\(q='it''s'\)\?|\/me\/drive\/root\/search\(q='it%27%27s'\)\?/);
});

test('metadata maps the audio facet to the shared audio metadata shape', async () => {
  const { provider, calls } = makeProvider([
    json(file('f1', 'Golden.m4a', 4096, {
      audio: { duration: 183000, title: 'Golden', artist: 'Ada', album: 'Records', genre: 'Pop', year: 1999 },
    })),
  ]);

  const details = await provider.getFileMetadata('f1');

  assert.match(calls[0].url, /\/me\/drive\/items\/f1\?/);
  assert.equal(details.id, 'f1');
  assert.equal(details.size, 4096);
  assert.equal(details.mimeType, 'audio/mp4');
  assert.equal(details.modifiedTime, '2025-01-02T00:00:00Z');
  assert.deepEqual(details.audioMediaMetadata, {
    durationMillis: 183000,
    title: 'Golden',
    artist: 'Ada',
    album: 'Records',
    genre: 'Pop',
    year: '1999',
  });
});

test('reads only the first chunk of a file for tags and artwork', async () => {
  const body = new Uint8Array(3 * 1024 * 1024);
  const { provider, calls } = makeProvider([
    () => new Response(body, { status: 206 }),
  ]);

  const header = await provider.readHeader('f9');

  assert.equal(header.size, 2 * 1024 * 1024);
  assert.match(calls[0].url, /\/me\/drive\/items\/f9\/content$/);
  assert.equal(calls[0].headers.Range, 'bytes=0-2097151');
});

test('playback source is an in-memory object URL of the full file', async () => {
  const { provider, calls } = makeProvider([
    () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
  ]);

  const url = await provider.getPlaybackSource('f7');

  assert.match(url, /^blob:/);
  assert.match(calls[0].url, /\/me\/drive\/items\/f7\/content$/);
  assert.equal(calls[0].headers.Range, undefined);
  URL.revokeObjectURL(url);
});

test('account name and email come from the signed-in user', async () => {
  const { provider, calls } = makeProvider([
    json({ displayName: 'Ada Lovelace', mail: 'ada@example.com', userPrincipalName: 'ada@contoso.test' }),
  ]);

  const account = await provider.getAccount();

  assert.match(calls[0].url, /\/v1\.0\/me\?/);
  assert.deepEqual(account, { name: 'Ada Lovelace', email: 'ada@example.com' });
});

test('account falls back to the user principal name when there is no mail address', async () => {
  const { provider } = makeProvider([
    json({ displayName: 'Ada', mail: null, userPrincipalName: 'ada@contoso.test' }),
  ]);

  const account = await provider.getAccount();

  assert.equal(account.email, 'ada@contoso.test');
});
