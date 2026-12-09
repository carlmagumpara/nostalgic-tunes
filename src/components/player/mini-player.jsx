import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FaExternalLinkAlt,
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

const PIP_WIDTH = 360;
const PIP_HEIGHT = 200;
const PANEL_WIDTH = 384;
const PANEL_HEIGHT = 176;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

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
  onPopOut,
  canPopOut = false,
  variant = 'page',
}) => {
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const [position, setPosition] = useState(null);
  const [dragging, setDragging] = useState(false);

  const clampPosition = useCallback((x, y) => {
    const panel = panelRef.current;
    const width = panel?.offsetWidth || PANEL_WIDTH;
    const height = panel?.offsetHeight || PANEL_HEIGHT;
    const padding = 8;
    const maxX = Math.max(padding, window.innerWidth - width - padding);
    const maxY = Math.max(padding, window.innerHeight - height - padding);

    return {
      x: clamp(x, padding, maxX),
      y: clamp(y, padding, maxY),
    };
  }, []);

  useEffect(() => {
    if (variant !== 'page') return undefined;

    const panel = panelRef.current;
    if (!panel) return undefined;

    const width = panel.offsetWidth || PANEL_WIDTH;
    const height = panel.offsetHeight || PANEL_HEIGHT;
    setPosition({
      x: Math.max(8, window.innerWidth - width - 12),
      y: Math.max(8, window.innerHeight - height - 128),
    });

    const onResize = () => {
      setPosition(current => (current ? clampPosition(current.x, current.y) : current));
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPosition, variant]);

  const onPointerDown = event => {
    if (variant !== 'page' || event.button !== 0) return;

    const target = event.target;
    if (
      target instanceof Element
      && target.closest('button, input, select, textarea, a, [role="progressbar"]')
    ) return;

    const panel = panelRef.current;
    if (!panel) return;

    const rect = panel.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    setDragging(true);
  };

  const onPointerMove = event => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    setPosition(clampPosition(
      event.clientX - drag.offsetX,
      event.clientY - drag.offsetY
    ));
  };

  const stopDragging = event => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    setDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const progress = Number.isFinite(currentTime) && Number.isFinite(duration) && duration > 0
    ? clamp((currentTime / duration) * 100, 0, 100)
    : 0;
  const artwork = currentTrack?.artUrl || currentTrack?.picture || logo;
  const artistLine = currentTrack
    ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ') || 'Unknown artist'
    : 'Upload a song to start listening';
  const formatTimeSafe = typeof formatPlaybackTime === 'function' ? formatPlaybackTime : () => '0:00';
  const isPip = variant === 'pip';
  const pagePositionClass = position ? '' : 'bottom-32 right-3 sm:bottom-36 sm:right-4';
  const panelClassName = isPip
    ? 'relative h-full w-full overflow-hidden bg-ink-900 text-white'
    : `fixed z-[65] w-[calc(100vw-1.5rem)] max-w-sm touch-none select-none overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl sm:w-96 ${
      dragging ? 'cursor-grabbing' : 'cursor-grab'
    } ${pagePositionClass}`;

  const panelStyle = !isPip && position
    ? {
        left: `${position.x}px`,
        top: `${position.y}px`,
        right: 'auto',
        bottom: 'auto',
      }
    : undefined;

  return (
    <aside
      ref={panelRef}
      aria-label="Floating miniplayer"
      className={panelClassName}
      style={panelStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
    >
      <div className="relative p-3">
        <IconButton
          label={isPip ? 'Return to in-app miniplayer' : 'Close miniplayer'}
          onClick={onClose}
          className="absolute right-2 top-2 h-8 w-8"
        >
          <FaTimes size={13} />
        </IconButton>

        {!isPip ? (
          <IconButton
            label="Play on top of other tabs"
            title={
              canPopOut
                ? 'Play on top of other tabs'
                : 'This browser does not support floating windows over other tabs'
            }
            onClick={onPopOut}
            disabled={!canPopOut}
            className="absolute right-9 top-2 h-8 w-8"
          >
            <FaExternalLinkAlt size={12} />
          </IconButton>
        ) : null}

        <div className={`flex min-w-0 items-center gap-3 ${isPip ? 'pr-9' : 'pr-16'}`}>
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
          aria-valuetext={`${formatTimeSafe(currentTime)} of ${formatTimeSafe(duration)}`}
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

  const pipWindowRef = useRef(null);
  const [pipTarget, setPipTarget] = useState(null);
  const [popOutError, setPopOutError] = useState('');

  const formatPlaybackTime = typeof formatTime === 'function' ? formatTime : () => '0:00';
  const canPopOut = typeof window !== 'undefined'
    && Boolean(window.documentPictureInPicture?.requestWindow)
    && Boolean(currentTrack);

  const closePip = useCallback(() => {
    pipWindowRef.current?.close();
    pipWindowRef.current = null;
    setPipTarget(null);
  }, []);

  const openOnTopOfOtherTabs = useCallback(async () => {
    const documentPictureInPicture = window.documentPictureInPicture;
    if (!documentPictureInPicture?.requestWindow || pipWindowRef.current) return;

    setPopOutError('');

    try {
      const pipWindow = await documentPictureInPicture.requestWindow({
        width: PIP_WIDTH,
        height: PIP_HEIGHT,
      });

      pipWindowRef.current = pipWindow;
      pipWindow.document.title = 'Nostalgic Tunes Miniplayer';
      pipWindow.document.documentElement.style.height = '100%';
      pipWindow.document.body.style.height = '100%';
      pipWindow.document.body.style.margin = '0';
      pipWindow.document.body.style.backgroundColor = '#0a0a0a';

      copyPipStyles(pipWindow);

      const container = pipWindow.document.createElement('div');
      container.style.height = '100%';
      pipWindow.document.body.appendChild(container);

      pipWindow.addEventListener('pagehide', () => {
        if (pipWindowRef.current === pipWindow) pipWindowRef.current = null;
        setPipTarget(null);
      }, { once: true });

      setPipTarget(container);
    } catch {
      pipWindowRef.current = null;
      setPipTarget(null);
      setPopOutError('Could not open a separate floating window. The browser may not allow it.');
    }
  }, []);

  useEffect(() => () => {
    pipWindowRef.current?.close();
    pipWindowRef.current = null;
  }, []);

  const sharedProps = {
    currentTrack,
    playlist,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    formatPlaybackTime,
    togglePlay,
    next,
    previous,
  };

  if (pipTarget) {
    return createPortal(
      <MiniPlayerCard
        {...sharedProps}
        variant="pip"
        onClose={closePip}
      />,
      pipTarget
    );
  }

  return (
    <>
      <MiniPlayerCard
        {...sharedProps}
        variant="page"
        onClose={onClose}
        onPopOut={openOnTopOfOtherTabs}
        canPopOut={canPopOut}
      />
      {popOutError ? (
        <p
          className="fixed bottom-28 right-3 z-[66] max-w-sm rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-slate-300 shadow-xl"
          role="status"
        >
          {popOutError}
        </p>
      ) : null}
    </>
  );
};

export default MiniPlayer;
