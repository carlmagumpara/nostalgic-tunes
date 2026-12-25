import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDropboxProvider } from '../src/providers/dropbox.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const makeProvider = (responses, { refreshed = 'fresh-token' } = {}) => {
  const calls = [];
  const queue = [...responses];

  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers || {}, body: init.body });
    const next = queue.shift();
    if (!next) throw new Error(`Unexpected request: ${url}`);
    return typeof next === 'function' ? next() : next;
  };

  const provider = createDropboxProvider({
    getAccessToken: async () => 'token-1',
    refreshAccessToken: async () => refreshed,
    fetchImpl,
  });

  return { provider, calls };
};

const folder = (id, name) => ({ '.tag': 'folder', id, name });
const file = (id, name, size = 100) => ({
  '.tag': 'file',
  id,
  name,
  size,
  server_modified: '2025-01-02T00:00:00Z',
});

test('lists the root with an empty path and pages with the cursor', async () => {
  const { provider, calls } = makeProvider([
    json({ entries: [file('id:a', 'one.mp3')], has_more: true, cursor: 'c1' }),
    json({ entries: [file('id:b', 'two.flac')], has_more: false, cursor: 'c2' }),
  ]);

  const files = await provider.listChildren('root');

  assert.deepEqual(files.map(item => item.id), ['id:a', 'id:b']);
  assert.equal(calls[0].url, 'https://api.dropboxapi.com/2/files/list_folder');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.deepEqual(JSON.parse(calls[0].body), { path: '' });
  assert.equal(calls[1].url, 'https://api.dropboxapi.com/2/files/list_folder/continue');
  assert.deepEqual(JSON.parse(calls[1].body), { cursor: 'c1' });
});

test('lists a folder by its id and keeps folders and audio only', async () => {
  const { provider, calls } = makeProvider([
    json({
      entries: [
        folder('id:dir', 'Albums'),
        file('id:song', 'Song.WAV'),
        file('id:doc', 'notes.txt'),
      ],
      has_more: false,
      cursor: 'c',
    }),
  ]);

  const files = await provider.listChildren('id:dir');

  assert.deepEqual(JSON.parse(calls[0].body), { path: 'id:dir' });
  assert.deepEqual(files.map(item => item.name), ['Albums', 'Song.WAV']);
  assert.equal(files[0].mimeType, 'application/vnd.google-apps.folder');
  assert.equal(files[1].mimeType, 'audio/wav');
});

test('retries once with a refreshed token after a 401', async () => {
  const { provider, calls } = makeProvider([
    json({ error_summary: 'expired_access_token/..', error: { '.tag': 'expired_access_token' } }, 401),
    json({ entries: [], has_more: false, cursor: 'c' }),
  ]);

  await provider.listChildren('root');

  assert.equal(calls[0].headers.Authorization, 'Bearer token-1');
  assert.equal(calls[1].headers.Authorization, 'Bearer fresh-token');
});

test('maps Dropbox errors to user-facing codes', async () => {
  const cases = [
    [json({ error_summary: 'path/not_found/..' }, 409), 'not-found'],
    [json({ error_summary: 'path/restricted_content/..' }, 409), 'forbidden'],
    [json({ error_summary: 'missing_scope/..' }, 403), 'forbidden'],
    [json({}, 429), 'quota'],
    [json({}, 500), 'unavailable'],
    [json({ error_summary: 'bad_path/..' }, 400), 'bad-request'],
    [json({}, 401), 'expired'],
  ];

  for (const [response, code] of cases) {
    const { provider } = makeProvider([response, response]);
    await assert.rejects(provider.getFileMetadata('id:x'), error => {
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

test('bad requests surface the summary Dropbox returns', async () => {
  const { provider } = makeProvider([
    json({ error_summary: 'bad_path/malformed' }, 400),
  ]);

  await assert.rejects(provider.listChildren('root'), error => {
    assert.equal(error.code, 'bad-request');
    assert.match(error.message, /bad_path\/malformed/);
    return true;
  });
});

test('searches by filename across Dropbox and keeps audio only', async () => {
  const { provider, calls } = makeProvider([
    json({
      matches: [
        { metadata: { '.tag': 'metadata', metadata: file('id:1', 'song.mp3') } },
        { metadata: { '.tag': 'metadata', metadata: file('id:2', 'notes.txt') } },
      ],
      has_more: true,
      cursor: 's1',
    }),
    json({
      matches: [
        { metadata: { '.tag': 'metadata', metadata: file('id:3', 'more.flac') } },
      ],
      has_more: false,
    }),
  ]);

  const files = await provider.searchFiles(' song ');

  assert.deepEqual(files.map(item => item.id), ['id:1', 'id:3']);
  assert.equal(calls[0].url, 'https://api.dropboxapi.com/2/files/search_v2');
  assert.equal(JSON.parse(calls[0].body).query, 'song');
  assert.equal(calls[1].url, 'https://api.dropboxapi.com/2/files/search/continue_v2');
});

test('metadata maps Dropbox fields to the shared file shape', async () => {
  const { provider, calls } = makeProvider([json(file('id:f1', 'Golden.m4a', 4096))]);

  const details = await provider.getFileMetadata('id:f1');

  assert.equal(calls[0].url, 'https://api.dropboxapi.com/2/files/get_metadata');
  assert.deepEqual(JSON.parse(calls[0].body), { path: 'id:f1' });
  assert.equal(details.id, 'id:f1');
  assert.equal(details.size, 4096);
  assert.equal(details.mimeType, 'audio/mp4');
  assert.equal(details.modifiedTime, '2025-01-02T00:00:00Z');
});

test('reads only the first chunk of a file for tags and artwork', async () => {
  const body = new Uint8Array(3 * 1024 * 1024);
  const { provider, calls } = makeProvider([
    () => new Response(body, { status: 206 }),
  ]);

  const header = await provider.readHeader('id:f9');

  assert.equal(header.size, 2 * 1024 * 1024);
  assert.equal(calls[0].url, 'https://content.dropboxapi.com/2/files/download');
  assert.deepEqual(JSON.parse(calls[0].headers['Dropbox-API-Arg']), { path: 'id:f9' });
  assert.equal(calls[0].headers.Range, 'bytes=0-2097151');
});

test('playback source is an in-memory object URL of the full file', async () => {
  const { provider, calls } = makeProvider([
    () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
  ]);

  const url = await provider.getPlaybackSource('id:f7');

  assert.match(url, /^blob:/);
  assert.deepEqual(JSON.parse(calls[0].headers['Dropbox-API-Arg']), { path: 'id:f7' });
  assert.equal(calls[0].headers.Range, undefined);
  URL.revokeObjectURL(url);
});

test('account name and email come from the current account', async () => {
  const { provider, calls } = makeProvider([
    json({ name: { display_name: 'Ada Lovelace' }, email: 'ada@example.com' }),
  ]);

  const account = await provider.getAccount();

  assert.equal(calls[0].url, 'https://api.dropboxapi.com/2/users/get_current_account');
  assert.deepEqual(account, { name: 'Ada Lovelace', email: 'ada@example.com' });
});
