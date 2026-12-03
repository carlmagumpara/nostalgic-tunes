const request = async (path, options = {}) => {
  const response = await fetch(path, {
    ...options,
    // Send our httpOnly nt_session cookie for per-user API enforcement.
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
};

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
 * Direct-to-Blob upload. The read/write token stays on the server; the
 * browser only receives a short-lived client token from /api/upload.
 */
export const uploadAsset = async (pathname, file, onProgress, access = 'private') => {
  // Loaded only when an upload starts to keep the player's initial bundle small.
  const { upload } = await import('@vercel/blob/client');

  return upload(pathname, file, {
    access,
    handleUploadUrl: '/api/upload',
    // @vercel/blob posts to /api/upload same-origin; our httpOnly cookie rides along.
    clientPayload: JSON.stringify({
      contentType: file.type,
      size: file.size,
    }),
    onUploadProgress: ({ percentage }) => {
      onProgress?.(percentage);
    },
  });
};

/** Clear the app session cookie on the server. */
export const logoutSession = () =>
  request('/api/logout', { method: 'POST' }).catch(() => {});
