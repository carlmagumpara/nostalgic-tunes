import { useEffect, useRef, useState } from 'react';
import {
  FaPause,
  FaPlay,
  FaSpinner,
  FaStepBackward,
  FaStepForward,
  FaTimes,
} from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import IconButton from 'src/components/ui/IconButton';
import { formatTime } from 'src/utils/audio';
import { MINI_PLAYER_CHANNEL } from 'src/utils';

const INITIAL_STATE = {
  currentTrack: null,
  playlistLength: 0,
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  connected: false,
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const ExternalMiniPlayer = () => {
  const channelRef = useRef(null);
  const [state, setState] = useState(INITIAL_STATE);

  const {
    currentTrack,
    playlistLength = 0,
    isPlaying,
    isBuffering,
    currentTime = 0,
    duration = 0,
    connected,
  } = state;

  useEffect(() => {
    document.title = currentTrack
      ? `${currentTrack.title || 'Nostalgic Tunes'} · Miniplayer`
      : 'Nostalgic Tunes Miniplayer';
  }, [currentTrack]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;

    const channel = new BroadcastChannel(MINI_PLAYER_CHANNEL);
    channelRef.current = channel;

    const requestState = () => channel.postMessage({ type: 'request-state' });
    const onMessage = event => {
      const message = event.data;

      if (message?.type === 'state') {
        setState({
          ...INITIAL_STATE,
          ...(message.state || {}),
          connected: true,
        });
      } else if (message?.type === 'main-close') {
        setState(current => ({ ...current, connected: false }));
        requestState();
      }
    };

    channel.addEventListener('message', onMessage);
    requestState();

    return () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const sendCommand = command => {
    if (!connected) return;
    channelRef.current?.postMessage({ type: 'command', command });
  };

  const closeMiniPlayer = () => {
    window.close();
  };

  const progress = Number.isFinite(Number(currentTime)) && Number.isFinite(Number(duration)) && Number(duration) > 0
    ? clamp((Number(currentTime) / Number(duration)) * 100, 0, 100)
    : 0;
  const artwork = currentTrack?.artUrl || currentTrack?.picture || logo;
  const artistLine = currentTrack
    ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ') || 'Unknown artist'
    : connected
      ? 'Upload a song to start listening'
      : 'Open Nostalgic Tunes in another tab';
  const canControl = Boolean(connected && currentTrack);
  const safeCurrentTime = Number.isFinite(Number(currentTime)) ? Number(currentTime) : 0;
  const safeDuration = Number.isFinite(Number(duration)) ? Number(duration) : 0;

  return (
    <main className="min-h-screen bg-ink-950 p-3 text-white" aria-label="External miniplayer">
      <section className="relative mx-auto flex min-h-[calc(100vh-1.5rem)] w-full max-w-sm flex-col justify-between overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl">
        <div className="relative p-3">
          <IconButton
            label="Close miniplayer"
            onClick={closeMiniPlayer}
            className="absolute right-2 top-2 h-8 w-8"
          >
            <FaTimes size={13} />
          </IconButton>

          <div className="flex min-w-0 items-center gap-3 pr-9">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-ink-800 ring-1 ring-ink-700">
              <img src={artwork} alt="" className="h-full w-full object-cover" />
              {isBuffering && currentTrack ? (
                <span className="absolute inset-0 flex items-center justify-center bg-black text-white">
                  <FaSpinner className="animate-spin" size={17} />
                </span>
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white" title={currentTrack?.title || ''}>
                {currentTrack?.title || (connected ? 'Nothing playing' : 'Nostalgic Tunes')}
              </p>
              <p className="truncate text-xs text-slate-400">{artistLine}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-2">
            <IconButton
              label="Previous track"
              onClick={() => sendCommand('previous')}
              disabled={!canControl || !playlistLength}
              className="h-9 w-9"
            >
              <FaStepBackward size={15} />
            </IconButton>
            <button
              type="button"
              onClick={() => sendCommand('togglePlay')}
              disabled={!canControl}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              aria-keyshortcuts="Space"
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition hover:bg-brand-300 disabled:pointer-events-none disabled:opacity-40"
            >
              {isPlaying ? <FaPause size={16} /> : <FaPlay size={16} />}
            </button>
            <IconButton
              label="Next track"
              onClick={() => sendCommand('next')}
              disabled={!canControl || !playlistLength}
              className="h-9 w-9"
            >
              <FaStepForward size={15} />
            </IconButton>
          </div>
        </div>

        <div className="px-3 pb-3">
          <div
            role="progressbar"
            aria-label="Playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-valuetext={`${formatTime(safeCurrentTime)} of ${formatTime(safeDuration)}`}
            className="h-1 overflow-hidden rounded-full bg-ink-700"
          >
            <div
              className="h-full rounded-full bg-white transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-slate-500">
            <span>{formatTime(safeCurrentTime)}</span>
            <span>{formatTime(safeDuration)}</span>
          </div>
          {!connected ? (
            <p className="mt-3 rounded-xl border border-ink-700 bg-ink-950 px-3 py-2 text-xs text-slate-300" role="status">
              Waiting for a Nostalgic Tunes tab to connect.
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
};

export default ExternalMiniPlayer;
