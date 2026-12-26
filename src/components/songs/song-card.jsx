import { FaHeart, FaPlay, FaRegHeart } from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import ProviderBadge from './provider-badge';

const SongCard = ({ song, onPlay, onToggleFavorite = null }) => (
  <div className="group relative flex min-w-0 flex-col gap-3">
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-ink-800">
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
        className="absolute bottom-3 right-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-xl transition hover:scale-105 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 focus:opacity-100"
      >
        <FaPlay size={15} className="ml-0.5" />
      </button>
      {onToggleFavorite ? (
        <button
          type="button"
          onClick={() => onToggleFavorite(song)}
          aria-label={song.favorite ? `Unfavorite ${song.title}` : `Favorite ${song.title}`}
          className={`absolute left-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition ${
            song.favorite ? '' : 'md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          {song.favorite ? <FaHeart size={13} /> : <FaRegHeart size={13} />}
        </button>
      ) : null}
    </div>
    <div className="min-w-0 px-0.5">
      <p className="truncate text-sm font-semibold text-slate-100" title={song.title}>{song.title}</p>
      <div className="mt-0.5 flex min-w-0 items-center gap-2">
        <p className="truncate text-xs text-slate-400">{song.artist}</p>
        <ProviderBadge provider={song.provider} className="hidden sm:inline-flex" />
      </div>
    </div>
  </div>
);

export default SongCard;
