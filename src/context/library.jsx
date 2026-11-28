import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createTracks, deleteTrack, getConfig, getTracks } from 'src/api/library';

const Context = createContext();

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

  const addTracks = useCallback(async items => {
    const data = await createTracks(items);
    setTracks(previous => [...previous, ...(data.tracks || [])]);
    return data.tracks || [];
  }, []);

  const removeTrack = useCallback(async id => {
    await deleteTrack(id);
    setTracks(previous => previous.filter(track => track.id !== id));
  }, []);

  return (
    <Context.Provider value={{ tracks, loading, error, refresh, addTracks, removeTrack, blobAccess }}>
      {children}
    </Context.Provider>
  );
};

export const useLibrary = () => useContext(Context) || {};
