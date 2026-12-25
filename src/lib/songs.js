export const stripExtension = name => String(name || 'Untitled').replace(/\.[^.]+$/, '');

/**
 * Builds a library record that references a cloud file. Nothing about the
 * audio itself is stored. Metadata priority: the provider's own audio metadata
 * (Drive only), then embedded ID3/MP4 tags, then the file name.
 */
export const songFromDriveFile = (file, { providerId = 'google-drive', accountEmail = '', tags = {}, importedAt = Date.now() } = {}) => {
  const meta = file.audioMediaMetadata || {};

  return {
    id: `${providerId}:${file.id}`,
    provider: providerId,
    providerFileId: file.id,
    accountEmail,
    fileName: file.name,
    mimeType: file.mimeType || '',
    fileSize: Number(file.size) || 0,
    modifiedTime: file.modifiedTime || '',
    title: meta.title || tags.title || stripExtension(file.name),
    artist: meta.artist || tags.artist || 'Unknown Artist',
    album: meta.album || tags.album || 'Unknown Album',
    genre: meta.genre || tags.genre || 'Unknown Genre',
    year: meta.year || tags.year || '',
    duration: meta.durationMillis ? Number(meta.durationMillis) / 1000 : 0,
    artwork: tags.artwork || '',
    dateAdded: importedAt,
    lastPlayedAt: 0,
    playCount: 0,
    favorite: false,
  };
};
