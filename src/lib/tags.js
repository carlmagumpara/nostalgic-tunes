import jsmediatags from 'jsmediatags';

const THUMBNAIL_SIZE = 256;

const readTags = blob => new Promise(resolve => {
  jsmediatags.read(blob, {
    onSuccess: result => resolve(result.tags || {}),
    onError: () => resolve({}),
  });
});

/** Downscales embedded cover art so thousands of covers stay small in IndexedDB. */
const toThumbnail = async ({ data, format }) => {
  const bitmap = await createImageBitmap(
    new Blob([new Uint8Array(data)], { type: format || 'image/jpeg' })
  );

  try {
    const scale = Math.min(1, THUMBNAIL_SIZE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    bitmap.close();
  }
};

/** Reads ID3 / MP4 tags and cover art from the start of a (partial) audio file. */
export const readEmbeddedTags = async blob => {
  const tags = await readTags(blob);
  const artwork = tags.picture?.data?.length
    ? await toThumbnail(tags.picture).catch(() => '')
    : '';

  return {
    title: tags.title || '',
    artist: tags.artist || '',
    album: tags.album || '',
    genre: tags.genre || '',
    year: tags.year || '',
    artwork,
  };
};
