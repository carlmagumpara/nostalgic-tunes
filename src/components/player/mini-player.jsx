import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FaPause,
  FaPlay,
  FaSpinner,
  FaStepBackward,
  FaStepForward,
  FaTimes,
} from 'react-icons/fa';
import { MdPictureInPicture } from 'react-icons/md';
import logo from 'src/assets/logo.png';
import IconButton from 'src/components/ui/IconButton';
import { useMusicPlayer } from 'src/context/music-player';
import { formatTime as formatTimeValue } from 'src/utils/audio';

const PIP_WIDTH = 360;
const PIP_HEIGHT = 200;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const safeNumber = value => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const copyPipStyles = pipWindow => {
  const pipDocument = pipWindow.document;
  const nodes = document.querySelectorAll('link[rel="stylesheet"], style');

  nodes.forEach(node => {
    const clone = node.cloneNode(true);

    if (node.tagName === 'LINK') {
      clone.setAttribute('href', node.href);
    }

    pipDocument.head.appendChild(clone);
  });
};

const MiniPlayerCard = ({
  currentTrack,
  playlist = [],
  isPlaying,
  isBuffering,
  currentTime = 0,
  duration = 0,
  formatPlaybackTime,
  togglePlay,
  next,
  previous,
  onClose,
}) => {
  const safeCurrentTime = safeNumber(currentTime);
  const safeDuration = safeNumber(duration);
  const progress = safeDuration > 0
    ? clamp((safeCurrentTime / safeDuration) * 100, 0, 100)
    : 0;
  const artwork = currentTrack?.artUrl || currentTrack?.picture || logo;
  const artistLine = currentTrack
    ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ') || 'Unknown artist'
    : 'Upload a song to start listening';
  const canControl = Boolean(currentTrack);
  const formatTime = typeof formatPlaybackTime === 'function' ? formatPlaybackTime : formatTimeValue;

  return (
    <aside aria-label="Picture-in-picture miniplayer" className="relative h-full w-full overflow-hidden bg-ink-900 text-white">
      <img
        src={artwork}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-black/60" />

      <div className="relative z-10 p-3">
        <IconButton
          label="Close picture-in-picture"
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
            <p className="truncate text-sm font-semibold text-white" title={currentTrack?.title || ''}>
              {currentTrack?.title || 'Nothing playing'}
            </p>
            <p className="truncate text-xs text-slate-400">{artistLine}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          <IconButton
            label="Previous track"
            onClick={() => previous()}
            disabled={!canControl || !playlist.length}
            className="h-9 w-9"
          >
            <FaStepBackward size={15} />
          </IconButton>
          <button
            type="button"
            onClick={togglePlay}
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
            onClick={() => next()}
            disabled={!canControl || !playlist.length}
            className="h-9 w-9"
          >
            <FaStepForward size={15} />
          </IconButton>
        </div>
      </div>

      <div className="relative z-10 px-3 pb-3">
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
      </div>
    </aside>
  );
};

const PictureInPictureButton = ({ disabled = false }) => {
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

  const pipWindowRef = useRef(null);
  const [pipTarget, setPipTarget] = useState(null);
  const [pipError, setPipError] = useState('');

  const closePictureInPicture = () => {
    const pipWindow = pipWindowRef.current;
    pipWindowRef.current = null;
    setPipTarget(null);
    setPipError('');
    pipWindow?.close();
  };

  const openPictureInPicture = async () => {
    if (disabled) return;

    if (pipWindowRef.current) {
      pipWindowRef.current.focus();
      return;
    }

    const documentPictureInPicture = window.documentPictureInPicture;
    if (!documentPictureInPicture?.requestWindow) {
      setPipError('Picture-in-picture is not supported in this browser.');
      return;
    }

    setPipError('');

    let pipWindow = null;

    try {
      pipWindow = await documentPictureInPicture.requestWindow({
        width: PIP_WIDTH,
        height: PIP_HEIGHT,
      });

      pipWindowRef.current = pipWindow;

      const pipDocument = pipWindow.document;
      pipDocument.title = 'Nostalgic Tunes Picture-in-picture';
      const base = pipDocument.createElement('base');
      base.setAttribute('href', document.baseURI);
      pipDocument.head.appendChild(base);
      pipDocument.documentElement.style.height = '100%';
      pipDocument.body.style.height = '100%';
      pipDocument.body.style.margin = '0';
      pipDocument.body.style.overflow = 'hidden';
      pipDocument.body.style.backgroundColor = '#0a0a0a';

      copyPipStyles(pipWindow);

      const container = pipDocument.createElement('div');
      container.style.height = '100%';
      container.style.width = '100%';
      pipDocument.body.appendChild(container);

      pipWindow.addEventListener('pagehide', () => {
        if (pipWindowRef.current === pipWindow) pipWindowRef.current = null;
        setPipTarget(currentTarget => (currentTarget === container ? null : currentTarget));
      }, { once: true });

      setPipTarget(container);
    } catch {
      pipWindow?.close();
      pipWindowRef.current = null;
      setPipTarget(null);
      setPipError('Could not open picture-in-picture. The browser may not allow it.');
    }
  };

  useEffect(() => () => {
    pipWindowRef.current?.close();
    pipWindowRef.current = null;
  }, []);

  return (
    <>
      <IconButton
        label="Open picture-in-picture"
        onClick={openPictureInPicture}
        disabled={disabled}
        active={Boolean(pipTarget)}
        aria-pressed={Boolean(pipTarget)}
      >
        <MdPictureInPicture size={18} />
      </IconButton>

      {pipTarget ? createPortal(
        <MiniPlayerCard
          currentTrack={currentTrack}
          playlist={playlist}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          currentTime={currentTime}
          duration={duration}
          formatPlaybackTime={formatTime}
          togglePlay={togglePlay}
          next={next}
          previous={previous}
          onClose={closePictureInPicture}
        />,
        pipTarget
      ) : null}

      {pipError ? (
        <p
          className="fixed bottom-28 right-3 z-[66] max-w-sm rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-slate-300 shadow-xl"
          role="status"
        >
          {pipError}
        </p>
      ) : null}
    </>
  );
};

export default PictureInPictureButton;
