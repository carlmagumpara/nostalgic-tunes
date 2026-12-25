import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildAuthorizeUrl,
  exchangeOneDriveCode,
  refreshOneDriveToken,
} from '../src/providers/onedrive-auth.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

test('authorize URL requests a code with PKCE and offline access, on the common endpoint', () => {
  const url = new URL(buildAuthorizeUrl({
    clientId: 'app-id',
    redirectUri: 'https://example.test/',
    challenge: 'challenge-value',
    state: 'state-value',
  }));

  assert.equal(url.origin + url.pathname, 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
  assert.equal(url.searchParams.get('client_id'), 'app-id');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://example.test/');
  assert.equal(url.searchParams.get('code_challenge'), 'challenge-value');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('state'), 'state-value');
  assert.equal(url.searchParams.get('scope'), 'Files.Read User.Read offline_access');
  assert.equal(url.searchParams.has('client_secret'), false);
});

test('code exchange sends the verifier with no client secret and returns tokens', async () => {
  const calls = [];
  const tokens = await exchangeOneDriveCode({
    clientId: 'app-id',
    code: 'auth-code',
    verifier: 'the-verifier',
    redirectUri: 'https://example.test/',
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3599 });
    },
  });

  const body = new URLSearchParams(calls[0].init.body);
  assert.equal(calls[0].url, 'https://login.microsoftonline.com/common/oauth2/v2.0/token');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(body.get('grant_type'), 'authorization_code');
  assert.equal(body.get('code'), 'auth-code');
  assert.equal(body.get('code_verifier'), 'the-verifier');
  assert.equal(body.get('client_id'), 'app-id');
  assert.equal(body.has('client_secret'), false);
  assert.deepEqual(tokens, { accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 3599 });
});

test('refresh uses the refresh token and returns a rotated refresh token when one is issued', async () => {
  const calls = [];
  const tokens = await refreshOneDriveToken({
    clientId: 'app-id',
    refreshToken: 'refresh-1',
    fetchImpl: async (url, init) => {
      calls.push(new URLSearchParams(init.body));
      return json({ access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3599 });
    },
  });

  assert.equal(calls[0].get('grant_type'), 'refresh_token');
  assert.equal(calls[0].get('refresh_token'), 'refresh-1');
  assert.equal(tokens.accessToken, 'access-2');
  assert.equal(tokens.refreshToken, 'refresh-2');
});

test('failed token requests surface Microsoft\'s description with the auth code', async () => {
  await assert.rejects(
    refreshOneDriveToken({
      clientId: 'app-id',
      refreshToken: 'revoked',
      fetchImpl: async () => json({ error: 'invalid_grant', error_description: 'AADSTS70008: refresh token expired' }, 400),
    }),
    error => {
      assert.equal(error.code, 'auth');
      assert.match(error.message, /AADSTS70008/);
      return true;
    }
  );
});

test('network failures during token requests are reported as network errors', async () => {
  await assert.rejects(
    exchangeOneDriveCode({
      clientId: 'app-id',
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
