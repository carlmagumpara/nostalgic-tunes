import { FOLDER_MIME, isAudioFile } from '../lib/drive-query.js';
import { CloudProviderError } from './errors.js';

const API = 'https://api.dropboxapi.com/2';
const CONTENT = 'https://content.dropboxapi.com/2';
const ROOT_ID = 'root';
const HEADER_BYTES = 2 * 1024 * 1024;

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

/** Maps a Dropbox entry to the shape the shared UI expects (same as Drive). */
const toFile = entry => {
  const folder = entry['.tag'] === 'folder';
  return {
    id: entry.id,
    name: entry.name,
    mimeType: folder ? FOLDER_MIME : mimeFor(entry.name),
    size: folder ? '' : entry.size ?? '',
    modifiedTime: entry.server_modified || '',
  };
};

const withDetail = (message, detail) => (detail ? `${message} (${detail})` : message);

/** Dropbox-API-Arg must be ASCII, so non-ASCII characters are escaped as \uXXXX. */
const apiArg = value => JSON.stringify(value)
  .replace(/[\u007f-\uffff]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

const errorFor = async response => {
  const { status } = response;
  const body = await response.clone().json().catch(() => null);
  const summary = String(body?.error_summary || '');

  if (status === 401) {
    return new CloudProviderError('Dropbox access has expired. Reconnect to keep playing.', 'expired');
  }
  if (status === 409 && /not_found|not_file|not_folder/.test(summary)) {
    return new CloudProviderError('This file was moved, deleted, or is no longer available.', 'not-found');
  }
  if (status === 409 && /restricted|permission|insufficient/.test(summary)) {
    return new CloudProviderError('Dropbox denied access to this file.', 'forbidden');
  }
  if (status === 403) {
    return new CloudProviderError('Dropbox denied access. Reconnect Dropbox and try again.', 'forbidden');
  }
  if (status === 409) {
    return new CloudProviderError(withDetail('Dropbox could not complete the request', summary), 'unknown');
  }
  if (status === 429) {
    return new CloudProviderError('Dropbox is rate limiting requests. Try again in a moment.', 'quota');
  }
  if (status === 400) {
    return new CloudProviderError(withDetail('Dropbox rejected the request', summary), 'bad-request');
  }
  if (status >= 500) {
    return new CloudProviderError('Dropbox is unavailable right now. Try again in a moment.', 'unavailable');
  }
  return new CloudProviderError(withDetail(`Dropbox request failed (${status})`, summary), 'unknown');
};

/**
 * Dropbox adapter. The access token is supplied by the caller and is kept in
 * memory only; this module never stores credentials. Folder IDs are Dropbox
 * `id:` paths, and the root is addressed as `'root'` (mapped to Dropbox's `''`).
 */
export const createDropboxProvider = ({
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
      throw new CloudProviderError('Network error reaching Dropbox. Check your connection.', 'network');
    }

    if (!response.ok) throw await errorFor(response);
    return response;
  };

  const rpc = async (endpoint, argument) => {
    const response = await send(`${API}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: argument === undefined ? 'null' : JSON.stringify(argument),
    });
    return response.json();
  };

  const pathFor = folderId => (folderId === ROOT_ID ? '' : folderId);

  const listAll = async folderId => {
    const entries = [];
    let page = await rpc('files/list_folder', { path: pathFor(folderId) });
    entries.push(...page.entries);

    while (page.has_more) {
      page = await rpc('files/list_folder/continue', { cursor: page.cursor });
      entries.push(...page.entries);
    }

    return entries;
  };

  const searchAll = async term => {
    const files = [];
    let page = await rpc('files/search_v2', {
      query: term,
      options: { filename_only: true, max_results: 1000 },
    });

    const collect = matches => {
      matches.forEach(match => {
        const entry = match.metadata?.metadata;
        if (entry) files.push(toFile(entry));
      });
    };

    collect(page.matches || []);

    while (page.has_more) {
      page = await rpc('files/search/continue_v2', { cursor: page.cursor });
      collect(page.matches || []);
    }

    return files;
  };

  const download = (fileId, headers = {}) => send(`${CONTENT}/files/download`, {
    method: 'POST',
    headers: { ...headers, 'Dropbox-API-Arg': apiArg({ path: fileId }) },
  });

  return {
    id: 'dropbox',
    name: 'Dropbox',

    /** Folders and audio files directly inside `folderId` ('root' for the top level). */
    listChildren: async folderId => (await listAll(folderId))
      .filter(entry => entry['.tag'] === 'folder' || entry['.tag'] === 'file')
      .map(toFile)
      .filter(file => file.mimeType === FOLDER_MIME || isAudioFile(file)),

    /** Audio files whose name matches `term`, across the whole Dropbox. */
    searchFiles: async term => (await searchAll(term.trim())).filter(isAudioFile),

    getFileMetadata: async fileId => toFile(await rpc('files/get_metadata', { path: fileId })),

    /** First chunk of a file, enough for embedded tags and cover art. */
    readHeader: async fileId => {
      const response = await download(fileId, { Range: `bytes=0-${HEADER_BYTES - 1}` });
      return (await response.blob()).slice(0, HEADER_BYTES);
    },

    /**
     * Full file for playback, returned as an in-memory object URL. The caller
     * must revoke it when the track changes.
     */
    getPlaybackSource: async fileId => {
      const response = await download(fileId);
      return URL.createObjectURL(await response.blob());
    },

    getAccount: async () => {
      const data = await rpc('users/get_current_account');
      return { name: data.name?.display_name || '', email: data.email || '' };
    },

    refreshAuthorization: refreshAccessToken,
  };
};
