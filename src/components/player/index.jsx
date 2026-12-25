import { useState } from 'react';
import {
  FaPause,
  FaPlay,
  FaRedo,
  FaRedoAlt,
  FaSpinner,
  FaStepBackward,
  FaStepForward,
  FaTimes,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';
import { MdOutlineShuffle, MdQueueMusic } from 'react-icons/md';
import { useMusicPlayer } from 'src/context/music-player';
import Drawer from 'src/components/ui/Drawer';
import IconButton from 'src/components/ui/IconButton';
import logo from 'src/assets/logo.png';
import PictureInPictureButton from './mini-player';
import Queue from './queue';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const Player = () => {
  const [queueOpen, setQueueOpen] = useState(false);
  const {
    currentTrack,
    playlist,
    isPlaying,
    isBuffering,
    error,
    clearError,
    currentTime,
    duration,
    volume,
    muted,
    rate,
    shuffle,
    repeat,
    formatTime,
    togglePlay,
    next,
    previous,
    seek,
    changeVolume,
    toggleMute,
    changeRate,
    toggleShuffle,
    cycleRepeat,
  } = useMusicPlayer();

  const progress = duration ? Math.min((currentTime / duration) * 100, 100) : 0;
  const volumePercent = muted ? 0 : volume * 100;

  return (
    <>
      {error ? (
        <div role="alert" className="fixed inset-x-3 bottom-28 z-[65] mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-900 px-4 py-2.5 text-sm text-slate-100">
          <span className="min-w-0 flex-1">{error.message}</span>
          {error.retry ? (
            <button type="button" onClick={error.retry} className="rounded-lg bg-ink-800 px-3 py-1 text-xs font-medium text-white ring-1 ring-ink-600 hover:bg-ink-700">
              Retry
            </button>
          ) : null}
          {error.skip ? (
            <button type="button" onClick={error.skip} className="rounded-lg bg-ink-800 px-3 py-1 text-xs font-medium text-white ring-1 ring-ink-600 hover:bg-ink-700">
              Skip
            </button>
          ) : null}
          <button type="button" aria-label="Dismiss error" onClick={clearError} className="opacity-70 hover:opacity-100">
            <FaTimes size={15} />
          </button>
        </div>
      ) : null}

      <nav
        aria-label="Music player"
        className="fixed inset-x-0 bottom-0 z-[60] border-t border-ink-700 bg-ink-950"
      >
        <div className="flex items-center gap-3 px-4 pt-2 sm:px-6">
          <span className="w-10 text-center text-[11px] tabular-nums text-slate-500">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="nt-range min-w-0 flex-1"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={event => seek(Number(event.target.value))}
            style={{ '--nt-fill': `${progress}%` }}
            aria-label="Seek"
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            disabled={!duration}
          />
          <span className="w-10 text-center text-[11px] tabular-nums text-slate-500">{formatTime(duration)}</span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2.5 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-ink-800 ring-1 ring-ink-700">
              <img src={currentTrack?.artwork || logo} alt="" className="h-full w-full object-cover" />
              {isBuffering && currentTrack ? (
                <span className="absolute inset-0 flex items-center justify-center bg-black text-white">
                  <FaSpinner className="animate-spin" size={18} />
                </span>
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {currentTrack?.title || 'Nothing playing'}
              </p>
              <p className="truncate text-xs text-slate-400">
                {currentTrack
                  ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ')
                  : 'Add music from cloud storage to start listening'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <IconButton label="Shuffle (S)" active={shuffle} onClick={toggleShuffle} aria-pressed={shuffle} aria-keyshortcuts="S">
              <MdOutlineShuffle size={20} />
            </IconButton>
            <IconButton label="Previous track (P)" onClick={previous} disabled={!playlist.length} aria-keyshortcuts="P">
              <FaStepBackward size={17} />
            </IconButton>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              aria-keyshortcuts="Space"
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black transition hover:bg-brand-300 disabled:pointer-events-none disabled:opacity-40"
            >
              {isPlaying ? <FaPause size={18} /> : <FaPlay size={18} />}
            </button>
            <IconButton label="Next track (N)" onClick={next} disabled={!playlist.length} aria-keyshortcuts="N">
              <FaStepForward size={17} />
            </IconButton>
            <IconButton
              label={`Repeat: ${repeat} (R)`}
              active={repeat !== 'off'}
              onClick={cycleRepeat}
              title={`Repeat: ${repeat} (R)`}
            >
              {repeat === 'one' ? <FaRedoAlt size={19} /> : <FaRedo size={19} />}
            </IconButton>
          </div>

          <div className="col-span-2 flex items-center justify-center gap-1 md:col-span-1 md:justify-end">
            <IconButton label={muted ? 'Unmute (M)' : 'Mute (M)'} onClick={toggleMute} aria-keyshortcuts="M">
              {muted || volume === 0 ? <FaVolumeMute size={18} /> : <FaVolumeUp size={18} />}
            </IconButton>
            <input
              type="range"
              className="nt-range w-20"
              min="0"
              max="1"
              step="0.01"
              value={muted ? 0 : volume}
              onChange={event => changeVolume(Number(event.target.value))}
              style={{ '--nt-fill': `${volumePercent}%` }}
              aria-label="Volume"
            />
            <select
              className="rounded-lg bg-ink-800 px-2 py-1 text-xs text-slate-300 ring-1 ring-ink-700 outline-none"
              value={rate}
              onChange={event => changeRate(Number(event.target.value))}
              aria-label="Playback speed"
              title="Playback speed"
            >
              {SPEEDS.map(speed => (
                <option key={speed} value={speed}>{speed}×</option>
              ))}
            </select>
            <PictureInPictureButton disabled={!currentTrack} />
            <IconButton label="Open queue" onClick={() => setQueueOpen(true)} className="relative">
              <MdQueueMusic size={21} />
              {playlist.length ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-200 px-1 text-[9px] font-bold text-black">
                  {playlist.length}
                </span>
              ) : null}
            </IconButton>
          </div>
        </div>
      </nav>

      <Drawer open={queueOpen} onClose={() => setQueueOpen(false)} title="Play queue">
        <Queue />
      </Drawer>
    </>
  );
};

export default Player;
