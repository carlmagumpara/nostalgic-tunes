import { useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import {
  FaPause,
  FaPlay,
  FaRedo,
  FaRedoAlt,
  FaSpinner,
  FaStepBackward,
  FaStepForward,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';
import { MdOutlineShuffle, MdQueueMusic } from 'react-icons/md';
import { useMusicPlayer } from 'src/context/music-player';
import logo from 'src/assets/logo.png';
import Queue from './queue';
import './index.scss';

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
        <div className="nt-player-error alert alert-danger py-2 mb-0" role="alert">
          <span className="flex-grow-1">{error}</span>
          <button type="button" className="btn-close btn-close-white btn-sm" aria-label="Dismiss error" onClick={clearError} />
        </div>
      ) : null}

      <nav className="nt-player" aria-label="Music player">
        <div className="nt-player__progress">
          <span className="nt-player__time">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="nt-range nt-player__seek"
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
          <span className="nt-player__time">{formatTime(duration)}</span>
        </div>

        <div className="nt-player__body">
          <div className="nt-player__track min-w-0">
            <div className="nt-player__art">
              <img src={currentTrack?.picture || logo} alt={currentTrack?.title || 'No artwork'} />
              {isBuffering && currentTrack ? (
                <span className="nt-player__buffering" aria-label="Buffering">
                  <FaSpinner className="fa-spin" />
                </span>
              ) : null}
            </div>
            <div className="min-w-0">
              <div className="nt-player__title text-truncate">
                {currentTrack?.title || 'Nothing playing'}
              </div>
              <div className="nt-player__meta text-truncate">
                {currentTrack
                  ? [currentTrack.artist, currentTrack.album].filter(Boolean).join(' · ')
                  : 'Upload a song to start listening'}
              </div>
            </div>
          </div>

          <div className="nt-player__controls">
            <button
              type="button"
              className={`nt-icon-button ${shuffle ? 'is-active' : ''}`}
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              aria-keyshortcuts="S"
              title="Shuffle (S)"
            >
              <MdOutlineShuffle size={20} />
            </button>
            <button
              type="button"
              className="nt-icon-button"
              onClick={previous}
              disabled={!playlist.length}
              aria-label="Previous track"
              aria-keyshortcuts="P"
              title="Previous (P)"
            >
              <FaStepBackward size={19} />
            </button>
            <button
              type="button"
              className="nt-player__play"
              onClick={togglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              aria-keyshortcuts="Space"
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <FaPause size={20} /> : <FaPlay size={20} />}
            </button>
            <button
              type="button"
              className="nt-icon-button"
              onClick={next}
              disabled={!playlist.length}
              aria-label="Next track"
              aria-keyshortcuts="N"
              title="Next (N)"
            >
              <FaStepForward size={19} />
            </button>
            <button
              type="button"
              className={`nt-icon-button ${repeat !== 'off' ? 'is-active' : ''}`}
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              title={`Repeat: ${repeat} (R)`}
            >
              {repeat === 'one' ? <FaRedoAlt size={20} /> : <FaRedo size={20} />}
            </button>
          </div>

          <div className="nt-player__extras">
            <button
              type="button"
              className="nt-icon-button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              aria-keyshortcuts="M"
              title={muted ? 'Unmute (M)' : 'Mute (M)'}
            >
              {muted || volume === 0 ? <FaVolumeMute size={19} /> : <FaVolumeUp size={19} />}
            </button>
            <input
              type="range"
              className="nt-range nt-player__volume"
              min="0"
              max="1"
              step="0.01"
              value={muted ? 0 : volume}
              onChange={event => changeVolume(Number(event.target.value))}
              style={{ '--nt-fill': `${volumePercent}%` }}
              aria-label="Volume"
            />
            <select
              className="nt-player__speed"
              value={rate}
              onChange={event => changeRate(Number(event.target.value))}
              aria-label="Playback speed"
              title="Playback speed"
            >
              {SPEEDS.map(speed => (
                <option key={speed} value={speed}>{speed}×</option>
              ))}
            </select>
            <button
              type="button"
              className="nt-icon-button"
              onClick={() => setQueueOpen(true)}
              aria-label="Open queue"
              title="Queue"
            >
              <MdQueueMusic size={22} />
            </button>
          </div>
        </div>
      </nav>

      <Offcanvas show={queueOpen} onHide={() => setQueueOpen(false)} placement="end" backdrop={false}>
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>Queue</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <Queue onClose={() => setQueueOpen(false)} />
        </Offcanvas.Body>
      </Offcanvas>
    </>
  );
};

export default Player;
