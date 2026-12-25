import { FILE_FIELDS, METADATA_FIELDS, childrenQuery, isAudioFile, searchQuery } from '../lib/drive-query.js';

const API = 'https://www.googleapis.com/drive/v3';
const PAGE_SIZE = 200;
const HEADER_BYTES = 2 * 1024 * 1024;

export class CloudProviderError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'CloudProviderError';
    this.code = code;
  }
}

const detailsFrom = async response => {
  const body = await response.clone().json().catch(() => null);
  const error = body?.error || {};
  return {
    message: error.message || '',
    reason: error.errors?.[0]?.reason || error.status || '',
  };
};

const withDetail = (message, detail) => (detail ? `${message} (${detail})` : message);

const errorFor = async response => {
  const { status } = response;
  const { message, reason } = await detailsFrom(response);

  if (status === 401) {
    return new CloudProviderError('Google Drive access has expired. Reconnect to keep playing.', 'expired');
  }
  if (status === 403 && /rateLimit|quota|downloadQuota/i.test(reason)) {
    return new CloudProviderError('Google Drive quota reached. Try again later.', 'quota');
  }
  if (status === 403) {
    return new CloudProviderError('Google Drive denied access. The file may no longer be shared with you, or permission was revoked.', 'forbidden');
  }
  if (status === 404) {
    return new CloudProviderError('This file was moved, deleted, or is no longer available.', 'not-found');
  }
  if (status === 429 || status >= 500) {
    return new CloudProviderError('Google Drive is unavailable right now. Try again in a moment.', 'unavailable');
  }
  if (status === 400) {
    return new CloudProviderError(withDetail('Google Drive rejected the request', message), 'bad-request');
  }
  return new CloudProviderError(withDetail(`Google Drive request failed (${status})`, message), 'unknown');
};

/**
 * Google Drive adapter. The access token is supplied by the caller and is kept
 * in memory only; this module never stores credentials.
 */
export const createGoogleDriveProvider = ({
  getAccessToken,
  refreshAccessToken,
  fetchImpl = (...args) => fetch(...args),
}) => {
  const attempt = (url, init, token) => fetchImpl(url, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
  });

  const send = async (url, init = {}) => {
    let response;

    try {
      response = await attempt(url, init, await getAccessToken());

      if (response.status === 401) {
        response = await attempt(url, init, await refreshAccessToken());
      }
    } catch (error) {
      if (error instanceof CloudProviderError) throw error;
      throw new CloudProviderError('Network error reaching Google Drive. Check your connection.', 'network');
    }

    if (!response.ok) throw await errorFor(response);
    return response;
  };

  const getJson = async (path, params = {}) => {
    const url = new URL(`${API}${path}`);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    });
    return (await send(url.toString())).json();
  };

  const listAll = async query => {
    const files = [];
    let pageToken;

    do {
      const page = await getJson('/files', {
        q: query,
        fields: `nextPageToken,files(${FILE_FIELDS})`,
        pageSize: PAGE_SIZE,
        pageToken,
      });
      files.push(...(page.files || []));
      pageToken = page.nextPageToken;
    } while (pageToken);

    return files;
  };

  return {
    id: 'google-drive',
    name: 'Google Drive',

    /** Folders and audio files directly inside `folderId` ('root' for My Drive). */
    listChildren: folderId => listAll(childrenQuery(folderId)),

    /** Audio files whose name matches `term`, across My Drive. */
    searchFiles: async term => (await listAll(searchQuery(term))).filter(isAudioFile),

    getFileMetadata: async fileId => getJson(`/files/${encodeURIComponent(fileId)}`, { fields: METADATA_FIELDS }),

    /** First chunk of a file, enough for embedded tags and cover art. */
    readHeader: async fileId => {
      const response = await send(`${API}/files/${encodeURIComponent(fileId)}?alt=media`, {
        headers: { Range: `bytes=0-${HEADER_BYTES - 1}` },
      });
      return (await response.blob()).slice(0, HEADER_BYTES);
    },

    /**
     * Full file for playback, returned as an in-memory object URL. The caller
     * must revoke it when the track changes.
     */
    getPlaybackSource: async fileId => {
      const response = await send(`${API}/files/${encodeURIComponent(fileId)}?alt=media`);
      return URL.createObjectURL(await response.blob());
    },

    getAccount: async () => {
      const data = await getJson('/about', { fields: 'user(displayName,emailAddress)' });
      return { name: data.user?.displayName || '', email: data.user?.emailAddress || '' };
    },

    refreshAuthorization: refreshAccessToken,
  };
};
