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
import { useMusicPlayer } from 'src/context/music-player';

const MiniPlayer = ({ onClose }) => {
  const {
    currentTrack,
    playlist = [],
    isPlaying,
    isBuffering,
    currentTime = 0,
    duration = 0,
    formatTime,
    togglePlay,
    next,
    previous,
  } = useMusicPlayer();

  const progress = Number.isFinite(currentTime) && Number.isFinite(duration) && duration > 0
    ? Math.min(Math.max((currentTime / duration) * 100, 0), 100)
    : 0;
  const artwork = currentTrack?.artUrl || currentTrack?.picture || logo;
  const artistLine = currentTrack
    ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ') || 'Unknown artist'
    : 'Upload a song to start listening';
  const formatPlaybackTime = typeof formatTime === 'function' ? formatTime : () => '0:00';

  return (
    <aside
      aria-label="Floating miniplayer"
      className="fixed bottom-32 right-3 z-[65] w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl sm:bottom-36 sm:right-4 sm:w-96"
    >
      <div className="relative p-3">
        <IconButton
          label="Close miniplayer"
          onClick={onClose}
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
            <p className="truncate text-sm font-semibold text-white">
              {currentTrack?.title || 'Nothing playing'}
            </p>
            <p className="truncate text-xs text-slate-400">{artistLine}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          <IconButton
            label="Previous track"
            onClick={previous}
            disabled={!playlist.length}
            className="h-9 w-9"
          >
            <FaStepBackward size={15} />
          </IconButton>
          <button
            type="button"
            onClick={togglePlay}
            disabled={!currentTrack}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            aria-keyshortcuts="Space"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition hover:bg-brand-300 disabled:pointer-events-none disabled:opacity-40"
          >
            {isPlaying ? <FaPause size={16} /> : <FaPlay size={16} />}
          </button>
          <IconButton
            label="Next track"
            onClick={next}
            disabled={!playlist.length}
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
          aria-valuetext={`${formatPlaybackTime(currentTime)} of ${formatPlaybackTime(duration)}`}
          className="h-1 overflow-hidden rounded-full bg-ink-700"
        >
          <div
            className="h-full rounded-full bg-white transition-[width]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </aside>
  );
};

export default MiniPlayer;
