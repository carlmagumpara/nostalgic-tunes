import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLibrary } from 'src/context/library';
import { useCloud } from 'src/context/cloud';
import { formatTime } from 'src/utils/audio';
import Player from 'src/components/player';

const Context = createContext();

const APP_TITLE = 'Nostalgic Tunes';
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;
const QUEUE_KEY = 'nt-queue';
const CURRENT_KEY = 'nt-current';
const SETTINGS_KEY = 'nt-settings';

const titleFor = (track, isPlaying) => {
  if (!track) return APP_TITLE;
  const label = [track.title, track.artist].filter(Boolean).join(' - ') || APP_TITLE;
  return isPlaying ? `♪ ${label}` : label;
};

const readStored = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const clamp = (value, min, max) => Math.min(Math.max(Number(value) || 0, min), max);

/** Object URLs hold file data in memory, so each one is released when replaced. */
const releaseSource = urlRef => {
  if (urlRef.current) {
    URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }
};

export const MusicPlayerProvider = ({ children }) => {
  const { tracks = [], loading, recordPlay, updateTrack } = useLibrary();
  const cloud = useCloud();
  const getPlaybackUrl = cloud?.getPlaybackUrl;

  const audioRef = useRef(null);
  const shouldPlayRef = useRef(false);
  const actionsRef = useRef({});
  const restoredRef = useRef(false);
  const loadRequestRef = useRef(0);
  const objectUrlRef = useRef(null);
  const loadRef = useRef(null);
  const currentTrackRef = useRef(null);
  const libraryRef = useRef({});

  const [playlist, setPlaylist] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [volume, setVolume] = useState(() => clamp(readStored('nt-volume', 0.8), 0, 1));
  const [muted, setMuted] = useState(() => Boolean(readStored('nt-muted', false)));
  const [rate, setRate] = useState(() => clamp(readStored('nt-rate', 1), 0.5, 3));
  const [shuffle, setShuffle] = useState(() => Boolean(readStored('nt-shuffle', false)));
  const [repeat, setRepeat] = useState(() => {
    const stored = readStored('nt-repeat', 'all');
    return ['off', 'all', 'one'].includes(stored) ? stored : 'all';
  });

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState(null);

  const currentTrack = playlist[currentIndex] || null;
  const currentTrackId = currentTrack?.id ?? null;
  currentTrackRef.current = currentTrack;
  libraryRef.current = { getPlaybackUrl, recordPlay, updateTrack };

  // Restore the queue from stored track IDs once the library is loaded, then
  // keep queue entries in sync with library edits (removals, metadata updates).
  useEffect(() => {
    if (loading) return;

    const byId = new Map(tracks.map(track => [track.id, track]));

    if (!restoredRef.current) {
      restoredRef.current = true;
      const ids = readStored(QUEUE_KEY, []);
      const restored = (Array.isArray(ids) ? ids : []).map(id => byId.get(id)).filter(Boolean);
      const index = readStored(CURRENT_KEY, 0);

      setPlaylist(restored);
      setCurrentIndex(Number.isInteger(index) && index >= 0 ? index : 0);
      return;
    }

    setPlaylist(previous => {
      const next = previous.filter(track => byId.has(track.id)).map(track => byId.get(track.id));
      const unchanged = next.length === previous.length && next.every((track, index) => track === previous[index]);
      return unchanged ? previous : next;
    });
  }, [tracks, loading]);

  useEffect(() => {
    if (!restoredRef.current) return;
    localStorage.setItem(QUEUE_KEY, JSON.stringify(playlist.map(track => track.id)));
  }, [playlist]);

  useEffect(() => {
    if (!restoredRef.current) return;
    localStorage.setItem(CURRENT_KEY, JSON.stringify(currentIndex));
  }, [currentIndex]);

  useEffect(() => {
    if (currentIndex > playlist.length - 1) {
      setCurrentIndex(0);
    }
  }, [currentIndex, playlist.length]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume, muted, rate, shuffle, repeat }));
  }, [volume, muted, rate, shuffle, repeat]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
    audio.muted = muted;
    audio.playbackRate = rate;
  }, [volume, muted, rate]);

  const failWith = useCallback((message, track) => {
    setError({
      message,
      retry: track ? () => {
        shouldPlayRef.current = true;
        loadRef.current?.(track);
      } : null,
      skip: () => actionsRef.current.next?.({ autoplay: true }),
    });
  }, []);

  const playPromise = useCallback(audio => {
    if (!audio) return;

    // Nothing loaded yet (e.g. a restored queue): fetch the source, then play.
    if (!audio.getAttribute('src')) {
      loadRef.current?.(currentTrackRef.current);
      return;
    }

    audio.play().catch(err => {
      if (err?.name === 'AbortError') return;
      shouldPlayRef.current = false;
      setIsPlaying(false);
      failWith('Playback could not start. Try another track.', currentTrackRef.current);
    });
  }, [failWith]);

  /**
   * Fetches the current track's source. Playback starts only when the user
   * asked for it, so restoring a session never downloads a full song.
   */
  const loadCurrent = useCallback(async track => {
    const audio = audioRef.current;
    const requestId = ++loadRequestRef.current;

    releaseSource(objectUrlRef);
    setCurrentTime(0);
    setDuration(0);
    setError(null);

    if (!audio) return;
    audio.removeAttribute('src');
    audio.load();

    if (!track) {
      setIsBuffering(false);
      return;
    }

    setIsBuffering(true);

    try {
      const url = await libraryRef.current.getPlaybackUrl(track);

      if (requestId !== loadRequestRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      objectUrlRef.current = url;
      audio.src = url;
      audio.load();
      libraryRef.current.recordPlay(track.id);

      if (shouldPlayRef.current) playPromise(audio);
    } catch (err) {
      if (requestId !== loadRequestRef.current) return;

      shouldPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      failWith(err?.message || `Could not load "${track.title}".`, track);
    }
  }, [playPromise, failWith]);

  loadRef.current = loadCurrent;

  // Switch sources when the track changes. Compare by ID, because library
  // updates replace track objects without changing which track is playing.
  useEffect(() => {
    if (shouldPlayRef.current) {
      loadCurrent(currentTrackRef.current);
      return;
    }

    loadRequestRef.current += 1;
    releaseSource(objectUrlRef);
    setCurrentTime(0);
    setDuration(0);
    setIsBuffering(false);
    setError(null);

    const audio = audioRef.current;
    if (audio) {
      audio.removeAttribute('src');
      audio.load();
    }
  }, [currentTrackId, loadCurrent]);

  const seek = useCallback(time => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;

    const next = clamp(time, 0, audio.duration);
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const changeVolume = useCallback(value => {
    const next = clamp(value, 0, 1);
    setVolume(next);
    if (next > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => setMuted(previous => !previous), []);

  const changeRate = useCallback(value => setRate(clamp(value, 0.5, 3)), []);

  const toggleShuffle = useCallback(() => setShuffle(previous => !previous), []);

  const cycleRepeat = useCallback(() => {
    setRepeat(previous => ({ off: 'all', all: 'one', one: 'off' }[previous] || 'all'));
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const track = currentTrackRef.current;
    if (!audio || !track) return;

    if (!audio.getAttribute('src')) {
      // A load is in progress: the same button cancels it.
      if (shouldPlayRef.current) {
        shouldPlayRef.current = false;
        loadRequestRef.current += 1;
        setIsBuffering(false);
        return;
      }

      shouldPlayRef.current = true;
      loadCurrent(track);
      return;
    }

    if (audio.paused) {
      // Resume after a pause where we left off, but restart a finished track.
      if (audio.ended) {
        audio.currentTime = 0;
        setCurrentTime(0);
      }
      shouldPlayRef.current = true;
      playPromise(audio);
    } else {
      shouldPlayRef.current = false;
      audio.pause();
    }
  }, [loadCurrent, playPromise]);

  const playAt = useCallback((index, tracksToPlay = null) => {
    if (tracksToPlay) setPlaylist(tracksToPlay);

    const list = tracksToPlay || playlist;
    if (!list.length) return;

    const next = clamp(index, 0, list.length - 1);
    shouldPlayRef.current = true;

    // Selecting the track that is already loaded does not change the current
    // track ID, so rewind and play it explicitly.
    if (list[next]?.id === currentTrackRef.current?.id) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        setCurrentTime(0);
        playPromise(audio);
      }
      return;
    }

    setCurrentIndex(next);
  }, [playlist, playPromise]);

  const next = useCallback((options = {}) => {
    if (!playlist.length) return;

    const audio = audioRef.current;
    // Manual skips keep the current play/pause state, but auto-advance at the
    // end of a track must keep playing even though the audio is now paused.
    const autoplay = options?.autoplay;
    shouldPlayRef.current = typeof autoplay === 'boolean'
      ? autoplay
      : Boolean(shouldPlayRef.current || (audio && !audio.paused));

    let index;

    if (shuffle && playlist.length > 1) {
      do {
        index = Math.floor(Math.random() * playlist.length);
      } while (index === currentIndex);
    } else if (currentIndex + 1 < playlist.length) {
      index = currentIndex + 1;
    } else if (repeat === 'all') {
      index = 0;
    } else {
      shouldPlayRef.current = false;
      return;
    }

    // A single-track queue (or repeat-all wrapping back to the same track)
    // does not change state, so the source-switching effect would never run.
    if (index === currentIndex) {
      if (audio && shouldPlayRef.current) {
        audio.currentTime = 0;
        setCurrentTime(0);
        playPromise(audio);
      }
      return;
    }

    setCurrentIndex(index);
  }, [playlist, shuffle, currentIndex, repeat, playPromise]);

  const previous = useCallback(() => {
    if (!playlist.length) return;

    const audio = audioRef.current;
    shouldPlayRef.current = Boolean(shouldPlayRef.current || (audio && !audio.paused));

    if (audio && audio.currentTime > 3) {
      seek(0);
      return;
    }

    setCurrentIndex(currentIndex > 0 ? currentIndex - 1 : (repeat === 'all' ? playlist.length - 1 : 0));
  }, [playlist.length, currentIndex, repeat, seek]);

  const removeFromQueue = useCallback(id => {
    const index = playlist.findIndex(item => item.id === id);
    if (index < 0) return;

    const updated = playlist.filter((_, itemIndex) => itemIndex !== index);
    if (index === currentIndex) shouldPlayRef.current = false;
    if (index < currentIndex) setCurrentIndex(currentIndex - 1);

    setPlaylist(updated);
  }, [playlist, currentIndex]);

  const clearQueue = useCallback(() => {
    shouldPlayRef.current = false;
    audioRef.current?.pause();
    setPlaylist([]);
    setCurrentIndex(0);
  }, []);

  const enqueue = useCallback(items => {
    if (!items.length) return;
    setPlaylist(previousQueue => [...previousQueue, ...items]);
  }, []);

  const handleLoadedMetadata = useCallback(event => {
    const value = Number.isFinite(event.target.duration) ? event.target.duration : 0;
    setDuration(value);

    const track = currentTrackRef.current;
    if (track && value && !track.duration) {
      libraryRef.current.updateTrack(track.id, { duration: value });
    }
  }, []);

  const handleTimeUpdate = useCallback(event => {
    setCurrentTime(event.target.currentTime);
  }, []);

  const handleEnded = useCallback(() => {
    const audio = audioRef.current;

    if (repeat === 'one' && audio) {
      audio.currentTime = 0;
      playPromise(audio);
      return;
    }

    next({ autoplay: true });
  }, [repeat, next, playPromise]);

  const handleError = useCallback(() => {
    const audio = audioRef.current;
    const track = currentTrackRef.current;

    // Errors from a source that was just released are expected; ignore them.
    if (!track || !audio?.getAttribute('src')) return;

    shouldPlayRef.current = false;
    setIsPlaying(false);
    setIsBuffering(false);

    const unsupported = audio.error?.code === MEDIA_ERR_SRC_NOT_SUPPORTED;
    failWith(
      unsupported
        ? `Your browser can't play "${track.title}" (${track.mimeType || 'this format'}).`
        : `"${track.title}" could not be played. The file may be unavailable.`,
      track
    );
  }, [failWith]);

  actionsRef.current = {
    togglePlay,
    next,
    previous,
    seek,
    changeVolume,
    toggleMute,
    changeRate,
    toggleShuffle,
    cycleRepeat,
  };

  // Media Session integration (OS-level controls and lock screen).
  useEffect(() => {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return undefined;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack?.title || 'Nostalgic Tunes',
      artist: currentTrack?.artist || '',
      album: currentTrack?.album || '',
      artwork: currentTrack?.artwork ? [{ src: currentTrack.artwork }] : [],
    });

    const handlers = {
      play: () => actionsRef.current.togglePlay(),
      pause: () => actionsRef.current.togglePlay(),
      previoustrack: () => actionsRef.current.previous(),
      nexttrack: () => actionsRef.current.next(),
      seekto: event => actionsRef.current.seek(event.seekTime ?? 0),
    };

    Object.entries(handlers).forEach(([action, handler]) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this browser.
      }
    });

    return () => {
      Object.keys(handlers).forEach(action => {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          // Unsupported action on this browser.
        }
      });
    };
  }, [currentTrack]);

  // Global keyboard shortcuts. Inputs keep their native behaviour.
  useEffect(() => {
    const onKeyDown = event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;

      const audio = audioRef.current;
      const actions = actionsRef.current;

      switch (event.key) {
        case ' ':
          event.preventDefault();
          actions.togglePlay();
          break;
        case 'ArrowRight':
          event.preventDefault();
          actions.seek((audio?.currentTime || 0) + 5);
          break;
        case 'ArrowLeft':
          event.preventDefault();
          actions.seek((audio?.currentTime || 0) - 5);
          break;
        case 'ArrowUp':
          event.preventDefault();
          actions.changeVolume((audio?.volume || 0) + 0.05);
          break;
        case 'ArrowDown':
          event.preventDefault();
          actions.changeVolume((audio?.volume || 0) - 0.05);
          break;
        case 'm':
        case 'M':
          actions.toggleMute();
          break;
        case 'n':
        case 'N':
          actions.next();
          break;
        case 'p':
        case 'P':
          actions.previous();
          break;
        case 's':
        case 'S':
          actions.toggleShuffle();
          break;
        case 'r':
        case 'R':
          actions.cycleRepeat();
          break;
        default:
          break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Show what is playing in the browser tab.
  useEffect(() => {
    document.title = titleFor(currentTrack, isPlaying);
  }, [currentTrack, isPlaying]);

  // Use the current track's cover art as the favicon. Replacing the link
  // element (instead of only changing href) makes browsers refresh the icon
  // reliably; the originals are put back when the track changes or clears.
  const artwork = currentTrack?.artwork;

  useEffect(() => {
    if (!artwork) return undefined;

    const originals = Array.from(document.querySelectorAll('link[rel="icon"]'));
    originals.forEach(icon => icon.remove());

    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.href = artwork;
    document.head.appendChild(icon);

    return () => {
      icon.remove();
      originals.forEach(original => document.head.appendChild(original));
    };
  }, [artwork]);

  const value = useMemo(() => ({
    audioRef,
    currentTrack,
    currentIndex,
    setCurrentIndex,
    playlist,
    setPlaylist,
    isPlaying,
    isBuffering,
    error,
    clearError: () => setError(null),
    currentTime,
    duration,
    volume,
    muted,
    rate,
    shuffle,
    repeat,
    formatTime,
    secondsToMinutes: formatTime,
    playAt,
    enqueue,
    togglePlay,
    next,
    previous,
    seek,
    changeVolume,
    toggleMute,
    changeRate,
    toggleShuffle,
    cycleRepeat,
    removeFromQueue,
    clearQueue,
  }), [
    currentTrack, currentIndex, playlist, isPlaying, isBuffering, error,
    currentTime, duration, volume, muted, rate, shuffle, repeat,
    playAt, enqueue, togglePlay, next, previous, seek, changeVolume, toggleMute,
    changeRate, toggleShuffle, cycleRepeat, removeFromQueue, clearQueue,
  ]);

  return (
    <Context.Provider value={value}>
      {children}
      <Player />
      <audio
        ref={audioRef}
        preload="none"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={() => setIsBuffering(false)}
        onEnded={handleEnded}
        onError={handleError}
      />
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context) || {};
