import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createGoogleDriveProvider, CloudProviderError } from 'src/providers/google-drive';
import { createDropboxProvider } from 'src/providers/dropbox';
import {
  buildAuthorizeUrl,
  createPkcePair,
  exchangeCode,
  randomToken,
  refreshDropboxToken,
} from 'src/providers/dropbox-auth';
import { createOneDriveProvider } from 'src/providers/onedrive';
import {
  buildAuthorizeUrl as buildOneDriveAuthorizeUrl,
  exchangeOneDriveCode,
  refreshOneDriveToken,
} from 'src/providers/onedrive-auth';
import { getMeta, removeMeta, setMeta } from 'src/lib/db';
import { useToast } from 'src/context/toast';

/**
 * Browser-only cloud connections. There is no backend and no client secret.
 * Each connected account's name, email, and (for Dropbox and OneDrive) refresh
 * token are persisted in IndexedDB, so a reload does not require reconnecting.
 * Short-lived access tokens stay in memory only.
 *
 * Google Drive uses the Google Identity Services token model (popup). It issues
 * no refresh token, so a reload re-requests a token silently using the saved
 * email as a hint. The browser may still block that popup if it is not
 * triggered by a click.
 * Dropbox and OneDrive use OAuth2 Authorization Code with PKCE (full-page redirect).
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const META_KEY = 'connection:google-drive';
const EXPIRY_MARGIN_MS = 60 * 1000;

const session = { token: null, expiresAt: 0, connected: false, hint: '' };
const GOOGLE_SESSION_KEY = 'nostalgic-tunes:google-session';

/* The access token is kept in sessionStorage so a page refresh in the same tab keeps it. */
const saveGoogleSession = () => {
  try {
    sessionStorage.setItem(GOOGLE_SESSION_KEY, JSON.stringify({ token: session.token, expiresAt: session.expiresAt }));
  } catch {
    // Storage unavailable: the token stays in memory only.
  }
};

const clearGoogleSession = () => {
  try {
    sessionStorage.removeItem(GOOGLE_SESSION_KEY);
  } catch {
    // Nothing was stored.
  }
};

const restoreGoogleSession = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(GOOGLE_SESSION_KEY) || 'null');
    if (saved?.token && saved.expiresAt > Date.now()) {
      session.token = saved.token;
      session.expiresAt = saved.expiresAt;
    }
  } catch {
    // Unreadable entry: ignore it and reconnect normally.
  }
};

const errorFromGis = error => {
  if (error?.type === 'popup_closed') {
    return new CloudProviderError('Sign-in was cancelled.', 'cancelled');
  }
  if (error?.type === 'popup_failed_to_open') {
    return new CloudProviderError('Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.', 'blocked');
  }
  return new CloudProviderError('Google sign-in failed. Try again.', 'auth');
};

const requestAccessToken = (prompt, hint = '') => new Promise((resolve, reject) => {
  const oauth2 = window.google?.accounts?.oauth2;

  if (!oauth2) {
    reject(new CloudProviderError('Google sign-in is still loading. Try again in a moment.', 'not-ready'));
    return;
  }

  const client = oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: DRIVE_SCOPE,
    callback: response => {
      if (response.error) {
        const denied = response.error === 'access_denied';
        reject(new CloudProviderError(
          denied
            ? 'Permission was denied, so Google Drive was not connected.'
            : `Google sign-in failed: ${response.error_description || response.error}`,
          denied ? 'denied' : 'auth'
        ));
        return;
      }

      session.token = response.access_token;
      session.expiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000 - EXPIRY_MARGIN_MS;
      saveGoogleSession();
      resolve(response.access_token);
    },
    error_callback: error => reject(errorFromGis(error)),
  });

  client.requestAccessToken(hint ? { prompt, hint } : { prompt });
});

const getAccessToken = async () => {
  if (session.token && session.expiresAt > Date.now()) return session.token;

  if (!session.connected) {
    throw new CloudProviderError('Connect Google Drive to play this song.', 'not-connected');
  }

  // Silent refresh: succeeds without a popup when the user already granted access.
  try {
    return await requestAccessToken('', session.hint);
  } catch {
    throw new CloudProviderError('Google Drive access has expired. Reconnect to keep playing.', 'expired');
  }
};

const refreshAccessToken = async () => {
  session.token = null;
  return getAccessToken();
};

const waitForGoogleIdentity = async (timeoutMs = 10000) => {
  const started = Date.now();
  while (!window.google?.accounts?.oauth2) {
    if (Date.now() - started > timeoutMs) return false;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return true;
};

let googleAutoReconnect = null;

/** Silently requests a Drive token for a saved account after load. Failures are ignored, so the Reconnect button remains. */
const autoReconnectGoogleDrive = () => {
  if (!googleAutoReconnect) {
    googleAutoReconnect = (async () => {
      if (!CLIENT_ID || !session.connected) return;
      if (session.token && session.expiresAt > Date.now()) return;
      if (!await waitForGoogleIdentity()) return;
      await requestAccessToken('', session.hint);
    })()
      .catch(() => {})
      .finally(() => {
        googleAutoReconnect = null;
      });
  }
  return googleAutoReconnect;
};

const drive = createGoogleDriveProvider({ getAccessToken, refreshAccessToken });

const DROPBOX_APP_KEY = import.meta.env.VITE_DROPBOX_APP_KEY || '';
const DROPBOX_META_KEY = 'connection:dropbox';
const DROPBOX_PENDING_KEY = 'nostalgic-tunes:dropbox-pending';
const DROPBOX_EXPIRED = 'Dropbox access has expired. Reconnect to keep playing.';
const dropboxSession = { token: null, refreshToken: null, expiresAt: 0, connected: false, account: null };

const persistDropbox = () => setMeta(DROPBOX_META_KEY, {
  account: dropboxSession.account,
  refreshToken: dropboxSession.refreshToken,
});

const setDropboxTokens = ({ accessToken, refreshToken, expiresIn }) => {
  dropboxSession.token = accessToken;
  dropboxSession.refreshToken = refreshToken || dropboxSession.refreshToken;
  dropboxSession.expiresAt = Date.now() + expiresIn * 1000 - EXPIRY_MARGIN_MS;
};

const dropboxSessionActive = () => Boolean(
  dropboxSession.refreshToken || (dropboxSession.token && dropboxSession.expiresAt > Date.now())
);

const getDropboxAccessToken = async () => {
  if (dropboxSession.token && dropboxSession.expiresAt > Date.now()) return dropboxSession.token;

  if (!dropboxSession.connected) {
    throw new CloudProviderError('Connect Dropbox to play this song.', 'not-connected');
  }
  if (!dropboxSession.refreshToken) {
    throw new CloudProviderError(DROPBOX_EXPIRED, 'expired');
  }

  try {
    const tokens = await refreshDropboxToken({
      clientId: DROPBOX_APP_KEY,
      refreshToken: dropboxSession.refreshToken,
    });
    setDropboxTokens(tokens);
    return tokens.accessToken;
  } catch (err) {
    if (err?.code !== 'network') {
      dropboxSession.refreshToken = null;
      persistDropbox().catch(() => {});
    }
    throw new CloudProviderError(DROPBOX_EXPIRED, 'expired');
  }
};

const refreshDropboxAccess = async () => {
  dropboxSession.token = null;
  dropboxSession.expiresAt = 0;
  return getDropboxAccessToken();
};

const dropbox = createDropboxProvider({
  getAccessToken: getDropboxAccessToken,
  refreshAccessToken: refreshDropboxAccess,
});

/** Redirects to Dropbox. The page leaves, so the returned promise never settles. */
const startDropboxSignIn = async () => {
  if (!DROPBOX_APP_KEY) {
    throw new CloudProviderError('Dropbox is not configured. Set VITE_DROPBOX_APP_KEY and reload.', 'not-configured');
  }

  const { verifier, challenge } = await createPkcePair();
  const state = randomToken();
  const pending = {
    verifier,
    state,
    redirectUri: `${window.location.origin}/`,
    returnTo: window.location.pathname,
  };

  sessionStorage.setItem(DROPBOX_PENDING_KEY, JSON.stringify(pending));
  window.location.assign(buildAuthorizeUrl({
    clientId: DROPBOX_APP_KEY,
    redirectUri: pending.redirectUri,
    challenge,
    state,
  }));

  return new Promise(() => {});
};

const readPendingSignIn = pendingKey => {
  try {
    return JSON.parse(sessionStorage.getItem(pendingKey) || 'null');
  } catch {
    return null;
  }
};

/** Returns the redirect parameters once, and only if they match a pending sign-in for `pendingKey`. */
const readSignInCallback = pendingKey => {
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state');
  if (!state || !(params.has('code') || params.has('error'))) return null;

  const pending = readPendingSignIn(pendingKey);
  if (!pending || pending.state !== state) return null;

  sessionStorage.removeItem(pendingKey);
  return { code: params.get('code'), error: params.get('error'), pending };
};

const completeDropboxSignIn = async ({ code, error, pending }) => {
  if (error) {
    const denied = error === 'access_denied';
    throw new CloudProviderError(
      denied ? 'Permission was denied, so Dropbox was not connected.' : 'Dropbox sign-in failed. Try again.',
      denied ? 'denied' : 'auth'
    );
  }

  const tokens = await exchangeCode({
    clientId: DROPBOX_APP_KEY,
    code,
    verifier: pending.verifier,
    redirectUri: pending.redirectUri,
  });
  setDropboxTokens(tokens);

  return dropbox.getAccount();
};

const disconnectDropboxSession = () => {
  const token = dropboxSession.token;

  if (token) {
    fetch('https://api.dropboxapi.com/2/auth/token/revoke', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  dropboxSession.token = null;
  dropboxSession.refreshToken = null;
  dropboxSession.expiresAt = 0;
  dropboxSession.connected = false;
  dropboxSession.account = null;
};

const ONEDRIVE_CLIENT_ID = import.meta.env.VITE_ONEDRIVE_CLIENT_ID || '';
const ONEDRIVE_META_KEY = 'connection:onedrive';
const ONEDRIVE_PENDING_KEY = 'nostalgic-tunes:onedrive-pending';
const ONEDRIVE_EXPIRED = 'OneDrive access has expired. Reconnect to keep playing.';
const oneDriveSession = { token: null, refreshToken: null, expiresAt: 0, connected: false, account: null };

const persistOneDrive = () => setMeta(ONEDRIVE_META_KEY, {
  account: oneDriveSession.account,
  refreshToken: oneDriveSession.refreshToken,
});

const setOneDriveTokens = ({ accessToken, refreshToken, expiresIn }) => {
  oneDriveSession.token = accessToken;
  oneDriveSession.refreshToken = refreshToken || oneDriveSession.refreshToken;
  oneDriveSession.expiresAt = Date.now() + expiresIn * 1000 - EXPIRY_MARGIN_MS;
};

const oneDriveSessionActive = () => Boolean(
  oneDriveSession.refreshToken || (oneDriveSession.token && oneDriveSession.expiresAt > Date.now())
);

const getOneDriveAccessToken = async () => {
  if (oneDriveSession.token && oneDriveSession.expiresAt > Date.now()) return oneDriveSession.token;

  if (!oneDriveSession.connected) {
    throw new CloudProviderError('Connect OneDrive to play this song.', 'not-connected');
  }
  if (!oneDriveSession.refreshToken) {
    throw new CloudProviderError(ONEDRIVE_EXPIRED, 'expired');
  }

  try {
    const tokens = await refreshOneDriveToken({
      clientId: ONEDRIVE_CLIENT_ID,
      refreshToken: oneDriveSession.refreshToken,
    });
    setOneDriveTokens(tokens);
    persistOneDrive().catch(() => {});
    return tokens.accessToken;
  } catch (err) {
    if (err?.code !== 'network') {
      oneDriveSession.refreshToken = null;
      persistOneDrive().catch(() => {});
    }
    throw new CloudProviderError(ONEDRIVE_EXPIRED, 'expired');
  }
};

const refreshOneDriveAccess = async () => {
  oneDriveSession.token = null;
  oneDriveSession.expiresAt = 0;
  return getOneDriveAccessToken();
};

const oneDrive = createOneDriveProvider({
  getAccessToken: getOneDriveAccessToken,
  refreshAccessToken: refreshOneDriveAccess,
});

/** Redirects to Microsoft. The page leaves, so the returned promise never settles. */
const startOneDriveSignIn = async () => {
  if (!ONEDRIVE_CLIENT_ID) {
    throw new CloudProviderError('OneDrive is not configured. Set VITE_ONEDRIVE_CLIENT_ID and reload.', 'not-configured');
  }

  const { verifier, challenge } = await createPkcePair();
  const state = randomToken();
  const pending = {
    verifier,
    state,
    redirectUri: `${window.location.origin}/`,
    returnTo: window.location.pathname,
  };

  sessionStorage.setItem(ONEDRIVE_PENDING_KEY, JSON.stringify(pending));
  window.location.assign(buildOneDriveAuthorizeUrl({
    clientId: ONEDRIVE_CLIENT_ID,
    redirectUri: pending.redirectUri,
    challenge,
    state,
  }));

  return new Promise(() => {});
};

const completeOneDriveSignIn = async ({ code, error, pending }) => {
  if (error) {
    const denied = error === 'access_denied';
    throw new CloudProviderError(
      denied ? 'Permission was denied, so OneDrive was not connected.' : 'OneDrive sign-in failed. Try again.',
      denied ? 'denied' : 'auth'
    );
  }

  const tokens = await exchangeOneDriveCode({
    clientId: ONEDRIVE_CLIENT_ID,
    code,
    verifier: pending.verifier,
    redirectUri: pending.redirectUri,
  });
  setOneDriveTokens(tokens);

  return oneDrive.getAccount();
};

/** Microsoft offers no token revocation for single-page apps, so this clears the local session only. */
const disconnectOneDriveSession = () => {
  oneDriveSession.token = null;
  oneDriveSession.refreshToken = null;
  oneDriveSession.expiresAt = 0;
  oneDriveSession.connected = false;
  oneDriveSession.account = null;
};

const Context = createContext(null);

export const CloudProvider = ({ children }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [account, setAccount] = useState(null);
  const [dropboxAccount, setDropboxAccount] = useState(null);
  const [oneDriveAccount, setOneDriveAccount] = useState(null);
  const [ready, setReady] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [dropboxActive, setDropboxActive] = useState(false);
  const [oneDriveActive, setOneDriveActive] = useState(false);

  const syncSession = useCallback(() => {
    setSessionActive(Boolean(session.token && session.expiresAt > Date.now()));
    setDropboxActive(dropboxSessionActive());
    setOneDriveActive(oneDriveSessionActive());
  }, []);

  useEffect(() => {
    let active = true;

    restoreGoogleSession();
    syncSession();

    Promise.all([getMeta(META_KEY), getMeta(DROPBOX_META_KEY), getMeta(ONEDRIVE_META_KEY)])
      .then(([stored, storedDropbox, storedOneDrive]) => {
        if (!active) return;
        setAccount(stored?.account || null);
        session.connected = Boolean(stored?.account);
        session.hint = stored?.account?.email || '';
        setDropboxAccount(current => current || storedDropbox?.account || null);
        dropboxSession.connected = dropboxSession.connected || Boolean(storedDropbox?.account);
        dropboxSession.account = dropboxSession.account || storedDropbox?.account || null;
        dropboxSession.refreshToken = dropboxSession.refreshToken || storedDropbox?.refreshToken || null;
        setOneDriveAccount(current => current || storedOneDrive?.account || null);
        oneDriveSession.connected = oneDriveSession.connected || Boolean(storedOneDrive?.account);
        oneDriveSession.account = oneDriveSession.account || storedOneDrive?.account || null;
        oneDriveSession.refreshToken = oneDriveSession.refreshToken || storedOneDrive?.refreshToken || null;
        syncSession();

        Promise.allSettled([
          autoReconnectGoogleDrive(),
          dropboxSession.refreshToken ? getDropboxAccessToken() : null,
          oneDriveSession.refreshToken ? getOneDriveAccessToken() : null,
        ]).then(syncSession);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [syncSession]);

  useEffect(() => {
    const callback = readSignInCallback(DROPBOX_PENDING_KEY);
    if (!callback) return undefined;

    completeDropboxSignIn(callback)
      .then(async info => {
        dropboxSession.connected = true;
        dropboxSession.account = info;
        await persistDropbox();
        setDropboxAccount(info);
        toast?.success('Dropbox connected');
      })
      .catch(err => {
        toast?.error(err.message || 'Could not connect Dropbox.');
      })
      .finally(() => {
        syncSession();
        navigate(callback.pending.returnTo || '/', { replace: true });
      });

    return undefined;
  }, [navigate, syncSession, toast]);

  useEffect(() => {
    const callback = readSignInCallback(ONEDRIVE_PENDING_KEY);
    if (!callback) return undefined;

    completeOneDriveSignIn(callback)
      .then(async info => {
        oneDriveSession.connected = true;
        oneDriveSession.account = info;
        await persistOneDrive();
        setOneDriveAccount(info);
        toast?.success('OneDrive connected');
      })
      .catch(err => {
        toast?.error(err.message || 'Could not connect OneDrive.');
      })
      .finally(() => {
        syncSession();
        navigate(callback.pending.returnTo || '/', { replace: true });
      });

    return undefined;
  }, [navigate, syncSession, toast]);

  const connectGoogleDrive = useCallback(async () => {
    if (!CLIENT_ID) {
      throw new CloudProviderError('Google Drive is not configured. Set VITE_GOOGLE_CLIENT_ID and reload.', 'not-configured');
    }

    await requestAccessToken('consent');
    session.connected = true;
    syncSession();

    const info = await drive.getAccount();
    session.hint = info.email || '';
    await setMeta(META_KEY, { account: info });
    setAccount(info);
    return info;
  }, [syncSession]);

  const disconnectGoogleDrive = useCallback(async () => {
    const token = session.token;

    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => {});
    }

    session.token = null;
    session.expiresAt = 0;
    session.connected = false;
    session.hint = '';
    clearGoogleSession();
    setSessionActive(false);
    setAccount(null);
    await removeMeta(META_KEY);
  }, []);

  const disconnectDropbox = useCallback(async () => {
    disconnectDropboxSession();
    syncSession();
    setDropboxAccount(null);
    await removeMeta(DROPBOX_META_KEY);
  }, [syncSession]);

  const disconnectOneDrive = useCallback(async () => {
    disconnectOneDriveSession();
    syncSession();
    setOneDriveAccount(null);
    await removeMeta(ONEDRIVE_META_KEY);
  }, [syncSession]);

  /** Resolves a cloud file to an in-memory object URL the caller must revoke. */
  const getPlaybackUrl = useCallback(async song => {
    const sources = { 'google-drive': drive, dropbox, onedrive: oneDrive };
    const source = Object.hasOwn(sources, song.provider) ? sources[song.provider] : null;

    if (!source) {
      throw new CloudProviderError('This song is not from a connected source.', 'unsupported');
    }

    try {
      return await source.getPlaybackSource(song.providerFileId);
    } finally {
      syncSession();
    }
  }, [syncSession]);

  const reconnectGoogleDrive = useCallback(async () => {
    await requestAccessToken('', session.hint);
    syncSession();
  }, [syncSession]);

  const providers = useMemo(() => ({
    'google-drive': {
      provider: drive,
      configured: Boolean(CLIENT_ID),
      connected: Boolean(account),
      account,
      sessionActive,
      connect: connectGoogleDrive,
      reconnect: reconnectGoogleDrive,
      disconnect: disconnectGoogleDrive,
    },
    dropbox: {
      provider: dropbox,
      configured: Boolean(DROPBOX_APP_KEY),
      connected: Boolean(dropboxAccount),
      account: dropboxAccount,
      sessionActive: dropboxActive,
      connect: startDropboxSignIn,
      reconnect: startDropboxSignIn,
      disconnect: disconnectDropbox,
    },
    onedrive: {
      provider: oneDrive,
      configured: Boolean(ONEDRIVE_CLIENT_ID),
      connected: Boolean(oneDriveAccount),
      account: oneDriveAccount,
      sessionActive: oneDriveActive,
      connect: startOneDriveSignIn,
      reconnect: startOneDriveSignIn,
      disconnect: disconnectOneDrive,
    },
  }), [
    account, sessionActive, connectGoogleDrive, reconnectGoogleDrive, disconnectGoogleDrive,
    dropboxAccount, dropboxActive, disconnectDropbox,
    oneDriveAccount, oneDriveActive, disconnectOneDrive,
  ]);

  const value = useMemo(() => ({
    drive,
    providers,
    ready,
    configured: Boolean(CLIENT_ID),
    connected: Boolean(account),
    account,
    sessionActive,
    connectGoogleDrive,
    reconnectGoogleDrive,
    disconnectGoogleDrive,
    getPlaybackUrl,
  }), [
    providers, ready, account, sessionActive, connectGoogleDrive, reconnectGoogleDrive,
    disconnectGoogleDrive, getPlaybackUrl,
  ]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useCloud = () => useContext(Context);
