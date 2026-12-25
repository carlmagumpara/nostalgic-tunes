import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  buildAuthorizeUrl,
  createPkcePair,
  exchangeCode,
  refreshDropboxToken,
} from '../src/providers/dropbox-auth.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

test('PKCE challenge is the base64url SHA-256 of the verifier', async () => {
  const { verifier, challenge } = await createPkcePair();

  const expected = createHash('sha256').update(verifier).digest('base64url');

  assert.equal(challenge, expected);
  assert.match(verifier, /^[A-Za-z0-9_-]{43,128}$/);
});

test('authorize URL requests a code with PKCE and offline access', () => {
  const url = new URL(buildAuthorizeUrl({
    clientId: 'app-key',
    redirectUri: 'https://example.test/',
    challenge: 'challenge-value',
    state: 'state-value',
  }));

  assert.equal(url.origin + url.pathname, 'https://www.dropbox.com/oauth2/authorize');
  assert.equal(url.searchParams.get('client_id'), 'app-key');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://example.test/');
  assert.equal(url.searchParams.get('code_challenge'), 'challenge-value');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('token_access_type'), 'offline');
  assert.equal(url.searchParams.get('state'), 'state-value');
  assert.equal(url.searchParams.has('client_secret'), false);
});

test('code exchange sends the verifier and returns tokens', async () => {
  const calls = [];
  const tokens = await exchangeCode({
    clientId: 'app-key',
    code: 'auth-code',
    verifier: 'the-verifier',
    redirectUri: 'https://example.test/',
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 14400 });
    },
  });

  const body = new URLSearchParams(calls[0].init.body);
  assert.equal(calls[0].url, 'https://api.dropboxapi.com/oauth2/token');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(body.get('grant_type'), 'authorization_code');
  assert.equal(body.get('code'), 'auth-code');
  assert.equal(body.get('code_verifier'), 'the-verifier');
  assert.equal(body.get('client_id'), 'app-key');
  assert.equal(body.has('client_secret'), false);
  assert.deepEqual(tokens, { accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 14400 });
});

test('refresh uses the refresh token and no redirect', async () => {
  const calls = [];
  const tokens = await refreshDropboxToken({
    clientId: 'app-key',
    refreshToken: 'refresh-1',
    fetchImpl: async (url, init) => {
      calls.push(new URLSearchParams(init.body));
      return json({ access_token: 'access-2', expires_in: 14400 });
    },
  });

  assert.equal(calls[0].get('grant_type'), 'refresh_token');
  assert.equal(calls[0].get('refresh_token'), 'refresh-1');
  assert.equal(tokens.accessToken, 'access-2');
  assert.equal(tokens.refreshToken, null);
});

test('failed token requests surface Dropbox\'s description with the auth code', async () => {
  await assert.rejects(
    refreshDropboxToken({
      clientId: 'app-key',
      refreshToken: 'revoked',
      fetchImpl: async () => json({ error: 'invalid_grant', error_description: 'refresh token revoked' }, 400),
    }),
    error => {
      assert.equal(error.code, 'auth');
      assert.match(error.message, /refresh token revoked/);
      return true;
    }
  );
});

test('network failures during token requests are reported as network errors', async () => {
  await assert.rejects(
    exchangeCode({
      clientId: 'app-key',
      code: 'c',
      verifier: 'v',
      redirectUri: 'https://example.test/',
      fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
    }),
    error => {
      assert.equal(error.code, 'network');
      return true;
    }
  );
});
