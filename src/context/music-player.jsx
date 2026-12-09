import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLibrary } from 'src/context/library';
import { formatTime } from 'src/utils/audio';
import { MINI_PLAYER_CHANNEL } from 'src/utils';
import Player from 'src/components/player';

const Context = createContext();

const APP_TITLE = 'Nostalgic Tunes';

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

export const MusicPlayerProvider = ({ children }) => {
  const { tracks = [], loading } = useLibrary();
  const audioRef = useRef(null);
  const shouldPlayRef = useRef(false);
  const actionsRef = useRef({});
  const miniPlayerChannelRef = useRef(null);
  const miniPlayerStateRef = useRef({});

  const [playlist, setPlaylist] = useState(() => {
    const stored = readStored('nt-queue', []);
    return Array.isArray(stored) ? stored : [];
  });
  const [currentIndex, setCurrentIndex] = useState(() => {
    const stored = readStored('nt-current', 0);
    return Number.isInteger(stored) && stored >= 0 ? stored : 0;
  });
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

  // Keep the queue in sync with the library (deletions, fresh deployments).
  useEffect(() => {
    if (loading) return;

    setPlaylist(previous => {
      const valid = previous.filter(item => tracks.some(track => track.id === item.id));
      return valid.length === previous.length ? previous : valid;
    });
  }, [tracks, loading]);

  useEffect(() => {
    if (currentIndex > playlist.length - 1) {
      setCurrentIndex(0);
    }
  }, [currentIndex, playlist.length]);

  useEffect(() => {
    localStorage.setItem('nt-queue', JSON.stringify(playlist));
  }, [playlist]);

  useEffect(() => {
    localStorage.setItem('nt-current', JSON.stringify(currentIndex));
  }, [currentIndex]);

  useEffect(() => {
    localStorage.setItem('nt-settings', JSON.stringify({ volume, muted, rate, shuffle, repeat }));
  }, [volume, muted, rate, shuffle, repeat]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
    audio.muted = muted;
    audio.playbackRate = rate;
  }, [volume, muted, rate]);

  const playPromise = useCallback(audio => {
    if (!audio || !audio.src) return;

    audio.play().catch(() => {
      setError('Playback could not start. Try another track.');
      setIsPlaying(false);
      shouldPlayRef.current = false;
    });
  }, []);

  // Load a new source only when the actual track changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setError(null);
    setCurrentTime(0);
    setDuration(0);
    setIsBuffering(Boolean(currentTrack));

    const source = currentTrack?.streamUrl || currentTrack?.fileUrl;

    if (!source) {
      audio.removeAttribute('src');
      audio.load();
      return;
    }

    audio.src = source;
    audio.load();

    if (shouldPlayRef.current) playPromise(audio);
  }, [currentTrack, playPromise]);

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
    if (!audio || !currentTrack) return;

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
  }, [currentTrack, playPromise]);

  const playAt = useCallback((index, tracksToPlay = null) => {
    if (tracksToPlay) setPlaylist(tracksToPlay);

    const list = tracksToPlay || playlist;
    if (!list.length) return;

    const next = clamp(index, 0, list.length - 1);
    shouldPlayRef.current = true;

    // Selecting the track that is already loaded does not re-run the
    // source-loading effect, so rewind and play it explicitly.
    if (list[next] === currentTrack) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        setCurrentTime(0);
        playPromise(audio);
      }
      return;
    }

    setCurrentIndex(next);
  }, [playlist, currentTrack, playPromise]);

  const next = useCallback((options = {}) => {
    if (!playlist.length) return;

    const audio = audioRef.current;
    // Manual skips keep the current play/pause state, but auto-advance at the
    // end of a track must keep playing even though the audio is now paused.
    const autoplay = options?.autoplay;
    shouldPlayRef.current = typeof autoplay === 'boolean'
      ? autoplay
      : Boolean(audio && !audio.paused);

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
    // does not change state, so the source-loading effect would never run.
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
    shouldPlayRef.current = Boolean(audio && !audio.paused);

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

  const handleLoadedMetadata = useCallback(event => {
    setDuration(Number.isFinite(event.target.duration) ? event.target.duration : 0);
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
    if (!currentTrack) return;

    setIsPlaying(false);
    setIsBuffering(false);
    setError(`Could not load "${currentTrack.title}". The file may be unsupported or unavailable.`);
  }, [currentTrack]);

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

  miniPlayerStateRef.current = {
    currentTrack,
    playlistLength: playlist.length,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
  };

  // Keep a separate external miniplayer tab in sync with this player.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;

    const channel = new BroadcastChannel(MINI_PLAYER_CHANNEL);
    miniPlayerChannelRef.current = channel;

    const sendState = () => {
      channel.postMessage({ type: 'state', state: miniPlayerStateRef.current });
    };

    const onMessage = event => {
      const message = event.data;

      if (message?.type === 'request-state') {
        sendState();
        return;
      }

      if (message?.type !== 'command') return;

      switch (message.command) {
        case 'togglePlay':
          actionsRef.current.togglePlay?.();
          break;
        case 'next':
          actionsRef.current.next?.();
          break;
        case 'previous':
          actionsRef.current.previous?.();
          break;
        default:
          break;
      }
    };

    channel.addEventListener('message', onMessage);
    sendState();

    return () => {
      channel.postMessage({ type: 'main-close' });
      channel.removeEventListener('message', onMessage);
      channel.close();
      miniPlayerChannelRef.current = null;
    };
  }, []);

  useEffect(() => {
    miniPlayerChannelRef.current?.postMessage({
      type: 'state',
      state: miniPlayerStateRef.current,
    });
  }, [currentTrack, playlist.length, isPlaying, isBuffering, currentTime, duration]);

  // Media Session integration (OS-level controls and lock screen).
  useEffect(() => {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return undefined;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack?.title || 'Nostalgic Tunes',
      artist: currentTrack?.artist || '',
      album: currentTrack?.album || '',
      artwork: currentTrack?.picture
        ? [{ src: currentTrack.artUrl || currentTrack.picture }]
        : [],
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
  useEffect(() => {
    const artwork = currentTrack?.artUrl || currentTrack?.picture;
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
  }, [currentTrack?.artUrl, currentTrack?.picture]);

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
    playAt, togglePlay, next, previous, seek, changeVolume, toggleMute,
    changeRate, toggleShuffle, cycleRepeat, removeFromQueue, clearQueue,
  ]);

  return (
    <Context.Provider value={value}>
      {children}
      <Player />
      <audio
        ref={audioRef}
        preload="metadata"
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
