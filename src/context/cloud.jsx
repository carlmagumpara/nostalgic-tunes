import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createGoogleDriveProvider, CloudProviderError } from 'src/providers/google-drive';
import { getMeta, removeMeta, setMeta } from 'src/lib/db';

/**
 * Browser-only Google Drive connection (Google Identity Services token model).
 * There is no backend and no client secret. The access token lives in memory
 * only and expires after about an hour. Only the connected account's name and
 * email are persisted, so the app can show who is connected after a reload.
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const META_KEY = 'connection:google-drive';
const EXPIRY_MARGIN_MS = 60 * 1000;

const session = { token: null, expiresAt: 0, connected: false };

const errorFromGis = error => {
  if (error?.type === 'popup_closed') {
    return new CloudProviderError('Sign-in was cancelled.', 'cancelled');
  }
  if (error?.type === 'popup_failed_to_open') {
    return new CloudProviderError('Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.', 'blocked');
  }
  return new CloudProviderError('Google sign-in failed. Try again.', 'auth');
};

const requestAccessToken = prompt => new Promise((resolve, reject) => {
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
      resolve(response.access_token);
    },
    error_callback: error => reject(errorFromGis(error)),
  });

  client.requestAccessToken({ prompt });
});

const getAccessToken = async () => {
  if (session.token && session.expiresAt > Date.now()) return session.token;

  if (!session.connected) {
    throw new CloudProviderError('Connect Google Drive to play this song.', 'not-connected');
  }

  // Silent refresh: succeeds without a popup when the user already granted access.
  try {
    return await requestAccessToken('');
  } catch {
    throw new CloudProviderError('Google Drive access has expired. Reconnect to keep playing.', 'expired');
  }
};

const refreshAccessToken = async () => {
  session.token = null;
  return getAccessToken();
};

const drive = createGoogleDriveProvider({ getAccessToken, refreshAccessToken });

const Context = createContext(null);

export const CloudProvider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);

  const syncSession = useCallback(() => {
    setSessionActive(Boolean(session.token && session.expiresAt > Date.now()));
  }, []);

  useEffect(() => {
    let active = true;

    getMeta(META_KEY)
      .then(stored => {
        if (!active) return;
        setAccount(stored?.account || null);
        session.connected = Boolean(stored?.account);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const connectGoogleDrive = useCallback(async () => {
    if (!CLIENT_ID) {
      throw new CloudProviderError('Google Drive is not configured. Set VITE_GOOGLE_CLIENT_ID and reload.', 'not-configured');
    }

    await requestAccessToken('consent');
    session.connected = true;
    syncSession();

    const info = await drive.getAccount();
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
    setSessionActive(false);
    setAccount(null);
    await removeMeta(META_KEY);
  }, []);

  /** Resolves a Drive file to an in-memory object URL the caller must revoke. */
  const getPlaybackUrl = useCallback(async song => {
    if (song.provider !== 'google-drive') {
      throw new CloudProviderError('This song is not from a connected source.', 'unsupported');
    }

    try {
      return await drive.getPlaybackSource(song.providerFileId);
    } finally {
      syncSession();
    }
  }, [syncSession]);

  const reconnectGoogleDrive = useCallback(async () => {
    await requestAccessToken('');
    syncSession();
  }, [syncSession]);

  const value = useMemo(() => ({
    drive,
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
    ready, account, sessionActive, connectGoogleDrive, reconnectGoogleDrive,
    disconnectGoogleDrive, getPlaybackUrl,
  ]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useCloud = () => useContext(Context);
