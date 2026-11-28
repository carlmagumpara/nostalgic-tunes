import { useState } from 'react';
import { ListGroup } from 'react-bootstrap';
import { FaPause, FaPlay, FaTrash } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMusicPlayer } from 'src/context/music-player';

function MusicItem({ index = null, item, onSelect, fromPlaylist = false, onRemove = null }) {
  const { currentTrack, isPlaying, togglePlay, formatTime } = useMusicPlayer();
  const [interacting, setInteracting] = useState(false);
  const isCurrent = currentTrack?.id === item.id;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({
    id: item.id,
    disabled: isCurrent || interacting,
    data: { item },
  });

  const style = {
    width: '100%',
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const action = () => {
    if (isCurrent) {
      togglePlay();
    } else if (onSelect && index !== null) {
      onSelect(item, index);
    }
  };

  return (
    <ListGroup.Item
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`nt-track d-flex justify-content-between align-items-center ${isCurrent ? 'nt-track--current' : ''}`}
    >
      <div className="d-flex min-w-0">
        <div className="flex-shrink-0">
          <img
            className="nt-track__art rounded border"
            src={item.picture}
            alt=""
            onError={event => { event.currentTarget.style.visibility = 'hidden'; }}
          />
        </div>
        <div className="flex-grow-1 ms-3 min-w-0">
          <h6 className="mb-0 small text-truncate">{item.title}</h6>
          <p
            className="mb-0 small text-secondary text-truncate"
            onMouseEnter={() => setInteracting(true)}
            onMouseLeave={() => setInteracting(false)}
          >
            <Link to={`/search/artist/${encodeURIComponent(item.artist || '')}`}>
              {item.artist || 'Unknown Artist'}
            </Link>
            {' | '}
            <Link to={`/search/album/${encodeURIComponent(item.album || '')}`}>
              {item.album || 'Unknown Album'}
            </Link>
            {item.duration ? ` · ${formatTime(item.duration)}` : ''}
          </p>
        </div>
      </div>
      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        {onRemove ? (
          <button
            type="button"
            className="nt-icon-button nt-icon-button--danger"
            aria-label={`Remove ${item.title}`}
            title={fromPlaylist ? 'Remove from queue' : 'Delete from library'}
            onMouseEnter={() => setInteracting(true)}
            onMouseLeave={() => setInteracting(false)}
            onClick={onRemove}
          >
            <FaTrash size={16} />
          </button>
        ) : null}
        <button
          type="button"
          className="nt-icon-button"
          aria-label={isCurrent && isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
          title={isCurrent && isPlaying ? 'Pause' : 'Play'}
          onMouseEnter={() => setInteracting(true)}
          onMouseLeave={() => setInteracting(false)}
          onClick={action}
        >
          {isCurrent && isPlaying ? <FaPause size={20} /> : <FaPlay size={20} />}
        </button>
      </div>
    </ListGroup.Item>
  );
}

export default MusicItem;
