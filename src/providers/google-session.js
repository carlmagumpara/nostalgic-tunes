import { CloudProviderError } from './errors.js';

const GOOGLE_SESSION_KEY = 'nostalgic-tunes:google-session';
const EXPIRY_MARGIN_MS = 60 * 1000;
const EXPIRED_MESSAGE = 'Google Drive access has expired. Reconnect to keep playing.';

/**
 * Google Drive access-token session. Google's GIS token model issues no refresh
 * token, so the short-lived token is kept in sessionStorage to survive a reload
 * in the same tab until it expires. Nothing is written to disk.
 *
 * `requestAccessToken` is injected (the GIS popup) and must resolve with
 * `{ access_token, expires_in }`.
 */
export const createGoogleSession = ({
  requestAccessToken,
  storage = () => sessionStorage,
  now = () => Date.now(),
  onExpired = () => {},
}) => {
  const state = { token: null, expiresAt: 0, connected: false, hint: '' };

  const getStorage = () => {
    try {
      return storage() || null;
    } catch {
      return null;
    }
  };

  const save = () => {
    const store = getStorage();
    try {
      store?.setItem(GOOGLE_SESSION_KEY, JSON.stringify({ token: state.token, expiresAt: state.expiresAt }));
    } catch {
      // Storage unavailable: the token stays in memory only.
    }
  };

  const clear = () => {
    state.token = null;
    state.expiresAt = 0;

    const store = getStorage();
    try {
      store?.removeItem(GOOGLE_SESSION_KEY);
    } catch {
      // Nothing was stored.
    }
  };

  const isActive = () => Boolean(state.token && state.expiresAt > now());

  const accept = response => {
    state.token = response.access_token;
    state.expiresAt = now() + (Number(response.expires_in) || 3600) * 1000 - EXPIRY_MARGIN_MS;
    save();
    return response.access_token;
  };

  const restore = () => {
    const store = getStorage();
    try {
      const saved = JSON.parse(store?.getItem(GOOGLE_SESSION_KEY) || 'null');
      if (saved?.token && saved.expiresAt > now()) {
        state.token = saved.token;
        state.expiresAt = saved.expiresAt;
      } else if (saved) {
        // Expired or malformed entry: drop it so a future load starts clean.
        clear();
      }
    } catch {
      clear();
    }
  };

  const request = async (prompt, hint = '') => accept(await requestAccessToken(prompt, hint));

  const getAccessToken = async () => {
    if (isActive()) return state.token;

    if (!state.connected) {
      throw new CloudProviderError('Connect Google Drive to play this song.', 'not-connected');
    }

    // Silent renewal succeeds without a popup when the user already granted access.
    try {
      return await request('', state.hint);
    } catch {
      clear();
      onExpired();
      throw new CloudProviderError(EXPIRED_MESSAGE, 'expired');
    }
  };

  const refreshAccessToken = async () => {
    clear();
    return getAccessToken();
  };

  const disconnect = () => {
    clear();
    state.connected = false;
    state.hint = '';
  };

  return {
    state,
    restore,
    save,
    clear,
    disconnect,
    isActive,
    request,
    getAccessToken,
    refreshAccessToken,
  };
};
