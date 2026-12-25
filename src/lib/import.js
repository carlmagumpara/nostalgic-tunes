import { readEmbeddedTags } from './tags.js';
import { songFromDriveFile } from './songs.js';

/**
 * Turns a cloud file into a library song. Only the first chunk of the file is
 * read (for embedded tags and cover art). The audio itself is never stored.
 */
export const buildDriveSong = async ({ drive, file, accountEmail, providerId = 'google-drive' }) => {
  let details = file;

  try {
    details = { ...file, ...(await drive.getFileMetadata(file.id)) };
  } catch (error) {
    if (error?.code === 'expired' || error?.code === 'not-connected') throw error;
  }

  let tags = {};

  try {
    const header = await drive.readHeader(file.id);
    tags = await readEmbeddedTags(header);
  } catch (error) {
    // Access problems must reach the caller; missing tags are not fatal.
    if (error?.code === 'expired' || error?.code === 'not-connected') throw error;
  }

  return songFromDriveFile(details, { providerId, accountEmail, tags });
};
