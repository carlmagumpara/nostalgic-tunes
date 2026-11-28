export const formatTime = seconds => {
  const value = Number(seconds);

  if (!Number.isFinite(value) || value < 0) return '0:00';

  const total = Math.floor(value);
  const minutes = Math.floor(total / 60);
  const remaining = String(total % 60).padStart(2, '0');

  return `${minutes}:${remaining}`;
};

export const formatBytes = bytes => {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value <= 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const size = value / 1024 ** exponent;

  return `${size.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
};

export const extensionForMimeType = mimeType => ({
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/x-m4a': 'm4a',
  'audio/mp4': 'm4a',
  'audio/x-mp4': 'm4a',
  'video/mp4': 'mp4',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
}[mimeType] || 'mp3');

const AUDIO_EXTENSIONS = new Set(['mp3', 'm4a', 'mp4', 'wav', 'aac', 'ogg']);

/** Preserves the uploaded filename's extension when it is a supported one. */
export const audioExtension = file => {
  const fromName = String(file?.name || '').split('.').pop().toLowerCase();
  return AUDIO_EXTENSIONS.has(fromName) ? fromName : extensionForMimeType(file?.type);
};

export const extensionForImageType = mimeType => ({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}[mimeType] || 'png');
