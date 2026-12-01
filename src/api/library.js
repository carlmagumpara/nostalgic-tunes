import { getAccessToken } from 'src/auth/auth0';

let sessionPromise = null;

const request = async (path, options = {}, retry = true) => {
  const response = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  // The session cookie may have expired. Refresh it once, then replay the call.
  if (response.status === 401 && retry && path !== '/api/session') {
    try {
      await ensureSession();
      return request(path, options, false);
    } catch {
      // Fall through and surface the original failure.
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
};

/** Exchanges the Auth0 access token for the app's httpOnly session cookie. */
export const ensureSession = () => {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const token = await getAccessToken();
      return request('/api/session', { method: 'POST', body: JSON.stringify({ token }) }, false);
    })().finally(() => {
      sessionPromise = null;
    });
  }

  return sessionPromise;
};

export const clearAppSession = () => request('/api/session', { method: 'DELETE' }, false);

export const getConfig = () => request('/api/config');

export const getTracks = () => request('/api/tracks');

export const createTracks = tracks =>
  request('/api/tracks', {
    method: 'POST',
    body: JSON.stringify({ tracks }),
  });

export const deleteTrack = id =>
  request(`/api/tracks?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

/**
 * Direct-to-Blob upload. The read/write token stays on the server; the browser
 * only receives a short-lived client token from /api/upload. The session
 * cookie is sent with that request automatically.
 */
export const uploadAsset = async (pathname, file, onProgress, access = 'private') => {
  // Loaded only when an upload starts to keep the player's initial bundle small.
  const { upload } = await import('@vercel/blob/client');

  return upload(pathname, file, {
    access,
    handleUploadUrl: '/api/upload',
    clientPayload: JSON.stringify({
      contentType: file.type,
      size: file.size,
    }),
    onUploadProgress: ({ percentage }) => {
      onProgress?.(percentage);
    },
  });
};
