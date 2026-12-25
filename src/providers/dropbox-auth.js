import { CloudProviderError } from './errors.js';

const AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token';
const DEFAULT_EXPIRY_SECONDS = 4 * 60 * 60;

const base64Url = bytes => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, '-')
  .replace(/\//g, '_')
  .replace(/=+$/, '');

/** Random URL-safe string, used for the OAuth `state` parameter. */
export const randomToken = (byteLength = 16) => base64Url(crypto.getRandomValues(new Uint8Array(byteLength)));

/** PKCE verifier and its S256 challenge. No client secret is involved. */
export const createPkcePair = async () => {
  const verifier = randomToken(48);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
};

export const buildAuthorizeUrl = ({ clientId, redirectUri, challenge, state }) => {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    token_access_type: 'offline',
    state,
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
};

const requestToken = async (params, fetchImpl) => {
  let response;

  try {
    response = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params).toString(),
    });
  } catch {
    throw new CloudProviderError('Network error reaching Dropbox. Check your connection.', 'network');
  }

  const body = await response.json().catch(() => null);

  if (!response.ok || !body?.access_token) {
    const detail = body?.error_description || body?.error || '';
    throw new CloudProviderError(
      detail ? `Dropbox sign-in failed: ${detail}` : 'Dropbox sign-in failed. Try again.',
      'auth'
    );
  }

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token || null,
    expiresIn: Number(body.expires_in) || DEFAULT_EXPIRY_SECONDS,
  };
};

export const exchangeCode = ({
  clientId,
  code,
  verifier,
  redirectUri,
  fetchImpl = (...args) => fetch(...args),
}) => requestToken({
  grant_type: 'authorization_code',
  code,
  code_verifier: verifier,
  client_id: clientId,
  redirect_uri: redirectUri,
}, fetchImpl);

export const refreshDropboxToken = ({
  clientId,
  refreshToken,
  fetchImpl = (...args) => fetch(...args),
}) => requestToken({
  grant_type: 'refresh_token',
  refresh_token: refreshToken,
  client_id: clientId,
}, fetchImpl);
