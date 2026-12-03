import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createTracks, deleteTrack, getConfig, getTracks } from 'src/api/library';
import { preloadMediaFiles, uncacheMediaFiles } from 'src/utils/media-cache';

const Context = createContext();

const mediaUrls = track => [
  track?.streamUrl || track?.fileUrl,
  track?.artUrl || track?.picture,
].filter(Boolean);

export const LibraryProvider = ({ children }) => {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [blobAccess, setBlobAccess] = useState('private');

  useEffect(() => {
    getConfig()
      .then(data => {
        if (data.access === 'public' || data.access === 'private') {
          setBlobAccess(data.access);
        }
      })
      .catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await getTracks();
      setTracks(data.tracks || []);
      setError(null);
      return data.tracks || [];
    } catch (err) {
      setError(err.message || 'Unable to load your library');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  // Warm the media cache after the library is loaded so playback and cover
  // art (including the tab favicon) don't have to hit the network later.
  useEffect(() => {
    if (loading || !tracks.length) return undefined;

    const urls = tracks.flatMap(mediaUrls);
    const timer = setTimeout(() => {
      preloadMediaFiles(urls).catch(() => {});
    }, 500);

    return () => clearTimeout(timer);
  }, [tracks, loading]);

  const addTracks = useCallback(async items => {
    const data = await createTracks(items);
    const incoming = data.tracks || [];
    const incomingIds = new Set(incoming.map(track => track.id));
    const replaced = tracks.filter(track => incomingIds.has(track.id));

    setTracks(previous => [
      ...previous.filter(track => !incomingIds.has(track.id)),
      ...incoming,
    ]);

    if (replaced.length) {
      uncacheMediaFiles(replaced.flatMap(mediaUrls)).catch(() => {});
    }

    return incoming;
  }, [tracks]);

  const removeTracks = useCallback(async ids => {
    const idList = [...new Set(ids)].filter(Boolean);
    if (!idList.length) return;
    const idSet = new Set(idList);
    const removed = tracks.filter(item => idSet.has(item.id));
    await Promise.all(idList.map(id => deleteTrack(id)));
    setTracks(previous => previous.filter(item => !idSet.has(item.id)));
    if (removed.length) uncacheMediaFiles(removed.flatMap(mediaUrls)).catch(() => {});
  }, [tracks]);

  const removeTrack = useCallback(async id => {
    await removeTracks([id]);
  }, [removeTracks]);

  return (
    <Context.Provider value={{ tracks, loading, error, refresh, addTracks, removeTrack, removeTracks, blobAccess }}>
      {children}
    </Context.Provider>
  );
};

export const useLibrary = () => useContext(Context) || {};
