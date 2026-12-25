export const FOLDER_MIME = 'application/vnd.google-apps.folder';

export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'];

/** Fields for listings: standard file properties only. */
export const FILE_FIELDS = 'id,name,mimeType,size,modifiedTime';

/** Fields for a single file: adds Drive's extracted audio tags. */
export const METADATA_FIELDS = `${FILE_FIELDS},audioMediaMetadata(durationMillis,title,artist,album,genre,year)`;

const extensionOf = name => {
  const index = String(name || '').lastIndexOf('.');
  return index < 0 ? '' : String(name).slice(index + 1).toLowerCase();
};

export const isFolder = file => file?.mimeType === FOLDER_MIME;

export const isAudioFile = file => {
  if (!file || isFolder(file)) return false;
  if (String(file.mimeType || '').startsWith('audio/')) return true;
  return AUDIO_EXTENSIONS.includes(extensionOf(file.name));
};

export const escapeQueryValue = value => String(value)
  .replace(/\\/g, '\\\\')
  .replace(/'/g, "\\'");

const audioNameClause = AUDIO_EXTENSIONS
  .map(extension => `name contains '.${extension}'`)
  .join(' or ');

const audioClause = `mimeType contains 'audio/' or ${audioNameClause}`;

export const childrenQuery = folderId =>
  `'${escapeQueryValue(folderId)}' in parents and trashed = false and (mimeType = '${FOLDER_MIME}' or ${audioClause})`;

export const searchQuery = term =>
  `name contains '${escapeQueryValue(term.trim())}' and trashed = false and (${audioClause})`;
