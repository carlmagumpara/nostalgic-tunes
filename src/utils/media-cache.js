const MEDIA_CACHE = 'nt-media-v1';
const CONCURRENCY = 3;

const cacheKey = url => {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.origin === window.location.origin ? `${parsed.pathname}${parsed.search}` : null;
  } catch {
    return null;
  }
};

/**
 * Warms the media cache in the background. Existing entries are skipped, and
 * a full cache stops the preload instead of failing the app.
 */
export const preloadMediaFiles = async (urls = []) => {
  if (!('caches' in window)) return;

  const pending = [...new Set(urls.map(cacheKey).filter(Boolean))];
  if (!pending.length) return;

  const cache = await caches.open(MEDIA_CACHE);
  const missing = [];

  for (const url of pending) {
    if (!(await cache.match(url))) missing.push(url);
  }

  let next = 0;
  let stopped = false;

  const worker = async () => {
    while (!stopped && next < missing.length) {
      const url = missing[next++];

      try {
        // Keep a single copy: Cache Storage serves the files, HTTP cache does not.
        const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
        if (response.ok) await cache.put(url, response);
      } catch (error) {
        if (error?.name === 'QuotaExceededError') {
          console.warn('Media cache is full; stopping the background preload.', error);
          stopped = true;
        }
        // A single unavailable file should not block the rest of the library.
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, missing.length) }, worker)
  );
};

export const uncacheMediaFiles = async (urls = []) => {
  if (!('caches' in window)) return;

  const cache = await caches.open(MEDIA_CACHE);
  await Promise.all([...new Set(urls.map(cacheKey).filter(Boolean))]
    .map(url => cache.delete(url)));
};

/** Drops every cached track, e.g. when another user signs in on this device. */
export const clearMediaCache = async () => {
  if (!('caches' in window)) return;
  await caches.delete(MEDIA_CACHE);
};
