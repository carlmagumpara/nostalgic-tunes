import { useState } from 'react';
import { FaPause, FaPlay, FaTrash } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMusicPlayer } from 'src/context/music-player';
import IconButton from 'src/components/ui/IconButton';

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

  const pauseInteraction = {
    onMouseEnter: () => setInteracting(true),
    onMouseLeave: () => setInteracting(false),
  };

  const action = () => {
    if (isCurrent) {
      togglePlay();
    } else if (onSelect && index !== null) {
      onSelect(item, index);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`flex cursor-grab items-center justify-between gap-3 rounded-xl border px-2.5 py-2.5 transition duration-150 active:cursor-grabbing ${
        isCurrent
          ? 'border-brand-500/30 bg-brand-500/10'
          : 'border-transparent hover:border-white/5 hover:bg-white/5'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <img
          className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
          src={item.artUrl || item.picture}
          alt=""
          onError={event => { event.currentTarget.style.visibility = 'hidden'; }}
        />
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${isCurrent ? 'text-brand-200' : 'text-slate-100'}`}>
            {item.title}
          </p>
          <p {...pauseInteraction} className="truncate text-xs text-slate-400">
            <Link className="transition hover:text-brand-300" to={`/search/artist/${encodeURIComponent(item.artist || '')}`}>
              {item.artist || 'Unknown Artist'}
            </Link>
            {' · '}
            <Link className="transition hover:text-brand-300" to={`/search/album/${encodeURIComponent(item.album || '')}`}>
              {item.album || 'Unknown Album'}
            </Link>
            {item.duration ? ` · ${formatTime(item.duration)}` : ''}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onRemove ? (
          <IconButton
            label={fromPlaylist ? `Remove ${item.title} from queue` : `Delete ${item.title}`}
            danger
            {...pauseInteraction}
            onClick={onRemove}
          >
            <FaTrash size={15} />
          </IconButton>
        ) : null}
        <IconButton
          label={isCurrent && isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
          {...pauseInteraction}
          onClick={action}
          className="bg-white/5 text-slate-200 hover:bg-brand-500/20 hover:text-brand-200"
        >
          {isCurrent && isPlaying ? <FaPause size={17} /> : <FaPlay size={17} />}
        </IconButton>
      </div>
    </div>
  );
}

export default MusicItem;
