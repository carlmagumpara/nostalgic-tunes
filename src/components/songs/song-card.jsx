import { FaHeart, FaPlay, FaRegHeart } from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import ProviderBadge from './provider-badge';

const SongCard = ({ song, onPlay, onToggleFavorite = null }) => (
  <div className="group relative flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-900 p-3 transition duration-150 hover:border-ink-600 hover:bg-ink-850">
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-ink-800 ring-1 ring-ink-700">
      <img
        src={song.artwork || logo}
        alt=""
        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
      />
      <button
        type="button"
        onClick={() => onPlay(song)}
        aria-label={`Play ${song.title}`}
        title={`Play ${song.title}`}
        className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg transition hover:bg-brand-300 md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 focus:opacity-100"
      >
        <FaPlay size={14} />
      </button>
      {onToggleFavorite ? (
        <button
          type="button"
          onClick={() => onToggleFavorite(song)}
          aria-label={song.favorite ? `Unfavorite ${song.title}` : `Favorite ${song.title}`}
          className={`absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition ${
            song.favorite ? '' : 'md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          {song.favorite ? <FaHeart size={13} /> : <FaRegHeart size={13} />}
        </button>
      ) : null}
    </div>
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-slate-100" title={song.title}>{song.title}</p>
      <div className="mt-0.5 flex min-w-0 items-center gap-2">
        <p className="truncate text-xs text-slate-400">{song.artist}</p>
        <ProviderBadge provider={song.provider} className="hidden sm:inline-flex" />
      </div>
    </div>
  </div>
);

export default SongCard;
