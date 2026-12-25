import { FOLDER_MIME, isAudioFile } from '../lib/drive-query.js';
import { CloudProviderError } from './errors.js';

const API = 'https://graph.microsoft.com/v1.0';
const ROOT_ID = 'root';
const PAGE_SIZE = 200;
const HEADER_BYTES = 2 * 1024 * 1024;
const LIST_FIELDS = 'id,name,size,lastModifiedDateTime,file,folder,audio';

const MIME_TYPES = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
};

const mimeFor = name => {
  const index = String(name || '').lastIndexOf('.');
  const extension = index < 0 ? '' : String(name).slice(index + 1).toLowerCase();
  return MIME_TYPES[extension] || '';
};

/** Maps a Graph driveItem to the shape the shared UI expects (same as Drive). */
const toFile = item => {
  const folder = Boolean(item.folder);
  const audio = item.audio;
  return {
    id: item.id,
    name: item.name,
    mimeType: folder ? FOLDER_MIME : item.file?.mimeType || mimeFor(item.name),
    size: folder ? '' : item.size ?? '',
    modifiedTime: item.lastModifiedDateTime || '',
    audioMediaMetadata: audio ? {
      durationMillis: audio.duration,
      title: audio.title,
      artist: audio.artist,
      album: audio.album,
      genre: audio.genre,
      year: audio.year ? String(audio.year) : '',
    } : undefined,
  };
};

const errorFor = async response => {
  const { status } = response;
  const body = await response.clone().json().catch(() => null);
  const detail = String(body?.error?.message || '');
  const withDetail = (message) => (detail ? `${message} (${detail})` : message);

  if (status === 401) {
    return new CloudProviderError('OneDrive access has expired. Reconnect to keep playing.', 'expired');
  }
  if (status === 403) {
    return new CloudProviderError('OneDrive denied access. Reconnect OneDrive and try again.', 'forbidden');
  }
  if (status === 404) {
    return new CloudProviderError('This file was moved, deleted, or is no longer available.', 'not-found');
  }
  if (status === 429) {
    return new CloudProviderError('OneDrive is rate limiting requests. Try again in a moment.', 'quota');
  }
  if (status === 400) {
    return new CloudProviderError(withDetail('OneDrive rejected the request'), 'bad-request');
  }
  if (status >= 500) {
    return new CloudProviderError('OneDrive is unavailable right now. Try again in a moment.', 'unavailable');
  }
  return new CloudProviderError(withDetail(`OneDrive request failed (${status})`), 'unknown');
};

/**
 * OneDrive adapter (Microsoft Graph). The access token is supplied by the
 * caller and is kept in memory only; this module never stores credentials.
 * Folder IDs are drive item IDs, and the root is addressed as `'root'`.
 */
export const createOneDriveProvider = ({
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
      throw new CloudProviderError('Network error reaching OneDrive. Check your connection.', 'network');
    }

    if (!response.ok) throw await errorFor(response);
    return response;
  };

  const getJson = async url => (await send(url)).json();

  const listAll = async firstUrl => {
    const items = [];
    let url = firstUrl;

    while (url) {
      const page = await getJson(url);
      items.push(...(page.value || []));
      url = page['@odata.nextLink'] || '';
    }

    return items;
  };

  const itemBase = fileId => (fileId === ROOT_ID
    ? `${API}/me/drive/root`
    : `${API}/me/drive/items/${encodeURIComponent(fileId)}`);

  const childrenUrl = folderId => {
    const url = new URL(`${itemBase(folderId)}/children`);
    url.searchParams.set('$select', LIST_FIELDS);
    url.searchParams.set('$top', String(PAGE_SIZE));
    return url.toString();
  };

  const searchUrl = term => {
    const literal = term.replace(/'/g, "''");
    const url = new URL(`${API}/me/drive/root/search(q='${encodeURIComponent(literal)}')`);
    url.searchParams.set('$select', LIST_FIELDS);
    url.searchParams.set('$top', String(PAGE_SIZE));
    return url.toString();
  };

  const content = (fileId, headers = {}) => send(`${itemBase(fileId)}/content`, { headers });

  return {
    id: 'onedrive',
    name: 'OneDrive',

    /** Folders and audio files directly inside `folderId` ('root' for the top level). */
    listChildren: async folderId => (await listAll(childrenUrl(folderId)))
      .map(toFile)
      .filter(file => file.mimeType === FOLDER_MIME || isAudioFile(file)),

    /** Audio files whose name matches `term`, across the whole OneDrive. */
    searchFiles: async term => (await listAll(searchUrl(term.trim())))
      .map(toFile)
      .filter(isAudioFile),

    getFileMetadata: async fileId => {
      const url = new URL(itemBase(fileId));
      url.searchParams.set('$select', LIST_FIELDS);
      return toFile(await getJson(url.toString()));
    },

    /** First chunk of a file, enough for embedded tags and cover art. */
    readHeader: async fileId => {
      const response = await content(fileId, { Range: `bytes=0-${HEADER_BYTES - 1}` });
      return (await response.blob()).slice(0, HEADER_BYTES);
    },

    /**
     * Full file for playback, returned as an in-memory object URL. The caller
     * must revoke it when the track changes.
     */
    getPlaybackSource: async fileId => {
      const response = await content(fileId);
      return URL.createObjectURL(await response.blob());
    },

    getAccount: async () => {
      const data = await getJson(`${API}/me?$select=displayName,mail,userPrincipalName`);
      return {
        name: data.displayName || '',
        email: data.mail || data.userPrincipalName || '',
      };
    },

    refreshAuthorization: refreshAccessToken,
  };
};
