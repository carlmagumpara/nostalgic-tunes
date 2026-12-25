import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getAll, putAll, removeAll } from 'src/lib/db';
import { addUnique, removeId } from 'src/lib/playlists';

const Context = createContext(null);

const newId = () => (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const LibraryProvider = ({ children }) => {
  const [tracks, setTracks] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const tracksRef = useRef([]);
  const playlistsRef = useRef([]);

  const commitTracks = useCallback(next => {
    tracksRef.current = next;
    setTracks(next);
  }, []);

  const commitPlaylists = useCallback(next => {
    playlistsRef.current = next;
    setPlaylists(next);
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([getAll('songs'), getAll('playlists')])
      .then(([songs, lists]) => {
        if (!active) return;
        commitTracks(songs);
        commitPlaylists(lists);
      })
      .catch(err => {
        if (active) setError(err?.message || 'Could not open your library storage.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [commitTracks, commitPlaylists]);

  /** Adds songs or refreshes existing ones, keeping favorites and play history. */
  const addSongs = useCallback(async incoming => {
    const existing = new Map(tracksRef.current.map(track => [track.id, track]));

    const merged = incoming.map(song => {
      const previous = existing.get(song.id);
      if (!previous) return song;

      return {
        ...song,
        dateAdded: previous.dateAdded,
        favorite: previous.favorite,
        lastPlayedAt: previous.lastPlayedAt,
        playCount: previous.playCount,
        duration: previous.duration || song.duration,
      };
    });

    await putAll('songs', merged);

    const incomingIds = new Set(merged.map(song => song.id));
    commitTracks([
      ...tracksRef.current.filter(track => !incomingIds.has(track.id)),
      ...merged,
    ]);

    return merged.length;
  }, [commitTracks]);

  const updateTrack = useCallback(async (id, patch) => {
    const current = tracksRef.current.find(track => track.id === id);
    if (!current) return;

    const updated = { ...current, ...patch };
    commitTracks(tracksRef.current.map(track => (track.id === id ? updated : track)));
    await putAll('songs', [updated]);
  }, [commitTracks]);

  const recordPlay = useCallback(id => {
    const current = tracksRef.current.find(track => track.id === id);
    if (!current) return Promise.resolve();

    return updateTrack(id, {
      lastPlayedAt: Date.now(),
      playCount: (current.playCount || 0) + 1,
    });
  }, [updateTrack]);

  const toggleFavorite = useCallback(id => {
    const current = tracksRef.current.find(track => track.id === id);
    if (!current) return Promise.resolve();

    return updateTrack(id, { favorite: !current.favorite });
  }, [updateTrack]);

  /** Removes songs from the library only. Files in cloud storage are never touched. */
  const removeTracks = useCallback(async ids => {
    const idList = [...new Set(ids)].filter(Boolean);
    if (!idList.length) return;

    const idSet = new Set(idList);
    await removeAll('songs', idList);
    commitTracks(tracksRef.current.filter(track => !idSet.has(track.id)));

    const changed = playlistsRef.current
      .filter(list => list.trackIds.some(id => idSet.has(id)))
      .map(list => ({ ...list, trackIds: list.trackIds.filter(id => !idSet.has(id)), updatedAt: Date.now() }));

    if (changed.length) {
      await putAll('playlists', changed);
      const changedIds = new Map(changed.map(list => [list.id, list]));
      commitPlaylists(playlistsRef.current.map(list => changedIds.get(list.id) || list));
    }
  }, [commitTracks, commitPlaylists]);

  const updatePlaylist = useCallback(async (id, change) => {
    const current = playlistsRef.current.find(list => list.id === id);
    if (!current) return;

    const updated = { ...current, ...change(current), updatedAt: Date.now() };
    commitPlaylists(playlistsRef.current.map(list => (list.id === id ? updated : list)));
    await putAll('playlists', [updated]);
  }, [commitPlaylists]);

  const createPlaylist = useCallback(async name => {
    const playlist = {
      id: newId(),
      name: name.trim(),
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await putAll('playlists', [playlist]);
    commitPlaylists([...playlistsRef.current, playlist]);
    return playlist.id;
  }, [commitPlaylists]);

  const renamePlaylist = useCallback((id, name) => updatePlaylist(id, () => ({ name: name.trim() })), [updatePlaylist]);

  const deletePlaylist = useCallback(async id => {
    await removeAll('playlists', [id]);
    commitPlaylists(playlistsRef.current.filter(list => list.id !== id));
  }, [commitPlaylists]);

  const addToPlaylist = useCallback((id, trackIds) => updatePlaylist(id, list => ({
    trackIds: addUnique(list.trackIds, trackIds),
  })), [updatePlaylist]);

  const removeFromPlaylist = useCallback((id, trackId) => updatePlaylist(id, list => ({
    trackIds: removeId(list.trackIds, trackId),
  })), [updatePlaylist]);

  const reorderPlaylist = useCallback((id, trackIds) => updatePlaylist(id, () => ({ trackIds })), [updatePlaylist]);

  const value = useMemo(() => ({
    tracks,
    playlists,
    loading,
    error,
    addSongs,
    updateTrack,
    recordPlay,
    toggleFavorite,
    removeTracks,
    removeTrack: id => removeTracks([id]),
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    reorderPlaylist,
  }), [
    tracks, playlists, loading, error, addSongs, updateTrack, recordPlay, toggleFavorite,
    removeTracks, createPlaylist, renamePlaylist, deletePlaylist, addToPlaylist,
    removeFromPlaylist, reorderPlaylist,
  ]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useLibrary = () => useContext(Context) || {};
