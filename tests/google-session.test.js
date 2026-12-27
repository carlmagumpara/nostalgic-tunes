import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGoogleSession } from '../src/providers/google-session.js';

const KEY = 'nostalgic-tunes:google-session';
const NOW = 1_000_000;

const memoryStorage = () => {
  const entries = new Map();
  return {
    getItem: key => (entries.has(key) ? entries.get(key) : null),
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
  };
};

const makeSession = ({
  store = memoryStorage(),
  now = () => NOW,
  requestAccessToken = async () => ({ access_token: 'fresh', expires_in: 3600 }),
  onExpired = () => {},
} = {}) => createGoogleSession({ storage: () => store, now, requestAccessToken, onExpired });

test('restores an unexpired token from sessionStorage', () => {
  const store = memoryStorage();
  store.setItem(KEY, JSON.stringify({ token: 'saved', expiresAt: NOW + 60_000 }));

  const session = makeSession({ store });
  session.restore();

  assert.equal(session.isActive(), true);
  assert.equal(session.state.token, 'saved');
});

test('drops an expired or malformed stored session', () => {
  for (const saved of [
    { token: 'old', expiresAt: NOW - 1 },
    { token: 'old', expiresAt: NOW },
    null,
    'not-json',
  ]) {
    const store = memoryStorage();
    if (saved !== null) store.setItem(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));

    const session = makeSession({ store });
    session.restore();

    assert.equal(session.isActive(), false);
    assert.equal(session.state.token, null);
    assert.equal(store.getItem(KEY), null);
  }
});

test('uses the cached token without calling GIS while active', async () => {
  let requests = 0;
  const session = makeSession({
    requestAccessToken: async () => {
      requests += 1;
      return { access_token: 'fresh', expires_in: 3600 };
    },
    store: memoryStorage(),
  });

  await session.request('consent');
  assert.equal(await session.getAccessToken(), 'fresh');
  assert.equal(requests, 1);
});

test('throws not-connected when no account has been saved', async () => {
  const session = makeSession();

  await assert.rejects(session.getAccessToken(), error => {
    assert.equal(error.code, 'not-connected');
    return true;
  });
});

test('silently renews an expired connected session and saves the new token', async () => {
  const store = memoryStorage();
  const calls = [];
  const session = makeSession({
    store,
    requestAccessToken: async (prompt, hint) => {
      calls.push({ prompt, hint });
      return { access_token: 'renewed', expires_in: 3600 };
    },
  });

  session.state.connected = true;
  session.state.hint = 'user@example.com';

  assert.equal(await session.getAccessToken(), 'renewed');
  assert.deepEqual(calls, [{ prompt: '', hint: 'user@example.com' }]);
  assert.equal(session.isActive(), true);
  assert.deepEqual(JSON.parse(store.getItem(KEY)), {
    token: 'renewed',
    expiresAt: NOW + 3600 * 1000 - 60 * 1000,
  });
});

test('clears the stale session and notifies listeners when renewal fails', async () => {
  const store = memoryStorage();
  store.setItem(KEY, JSON.stringify({ token: 'stale', expiresAt: NOW - 1000 }));
  let expiredCount = 0;

  const session = makeSession({
    store,
    onExpired: () => { expiredCount += 1; },
    requestAccessToken: async () => { throw new Error('popup blocked'); },
  });
  session.state.connected = true;
  session.restore();

  await assert.rejects(session.getAccessToken(), error => {
    assert.equal(error.code, 'expired');
    assert.match(error.message, /Reconnect/);
    return true;
  });

  assert.equal(expiredCount, 1);
  assert.equal(session.state.token, null);
  assert.equal(session.state.expiresAt, 0);
  assert.equal(store.getItem(KEY), null);
});

test('refreshAccessToken clears the token before requesting a new one', async () => {
  const store = memoryStorage();
  let requests = 0;
  const session = makeSession({
    store,
    requestAccessToken: async () => {
      requests += 1;
      return { access_token: `token-${requests}`, expires_in: 3600 };
    },
  });

  session.state.connected = true;
  await session.request('consent');
  assert.equal(await session.refreshAccessToken(), 'token-2');
  assert.equal(session.state.token, 'token-2');
});

test('disconnect clears the stored token and connection state', async () => {
  const store = memoryStorage();
  const session = makeSession({ store });

  await session.request('consent');
  session.state.connected = true;
  session.state.hint = 'user@example.com';
  session.disconnect();

  assert.equal(session.isActive(), false);
  assert.equal(session.state.connected, false);
  assert.equal(session.state.hint, '');
  assert.equal(store.getItem(KEY), null);
});

test('works when sessionStorage is unavailable', async () => {
  const session = createGoogleSession({
    storage: () => { throw new Error('blocked'); },
    now: () => NOW,
    requestAccessToken: async () => ({ access_token: 'memory-only', expires_in: 3600 }),
  });

  session.restore();
  assert.equal(session.isActive(), false);
  assert.equal(await session.request('consent'), 'memory-only');
  assert.equal(session.isActive(), true);
  session.clear();
  assert.equal(session.isActive(), false);
});
