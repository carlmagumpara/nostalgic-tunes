import { CloudProviderError } from './errors.js';

export { createPkcePair, randomToken } from './pkce.js';

/** `common` accepts personal Microsoft accounts and work or school accounts. */
const AUTHORITY = 'https://login.microsoftonline.com/common/oauth2/v2.0';
const AUTHORIZE_URL = `${AUTHORITY}/authorize`;
const TOKEN_URL = `${AUTHORITY}/token`;
export const ONEDRIVE_SCOPES = 'Files.Read User.Read offline_access';
const DEFAULT_EXPIRY_SECONDS = 60 * 60;

export const buildAuthorizeUrl = ({ clientId, redirectUri, challenge, state }) => {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    response_mode: 'query',
    scope: ONEDRIVE_SCOPES,
    code_challenge: challenge,
    code_challenge_method: 'S256',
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
    throw new CloudProviderError('Network error reaching Microsoft. Check your connection.', 'network');
  }

  const body = await response.json().catch(() => null);

  if (!response.ok || !body?.access_token) {
    const detail = body?.error_description || body?.error || '';
    throw new CloudProviderError(
      detail ? `OneDrive sign-in failed: ${detail}` : 'OneDrive sign-in failed. Try again.',
      'auth'
    );
  }

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token || null,
    expiresIn: Number(body.expires_in) || DEFAULT_EXPIRY_SECONDS,
  };
};

export const exchangeOneDriveCode = ({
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
  scope: ONEDRIVE_SCOPES,
}, fetchImpl);

export const refreshOneDriveToken = ({
  clientId,
  refreshToken,
  fetchImpl = (...args) => fetch(...args),
}) => requestToken({
  grant_type: 'refresh_token',
  refresh_token: refreshToken,
  client_id: clientId,
  scope: ONEDRIVE_SCOPES,
}, fetchImpl);
