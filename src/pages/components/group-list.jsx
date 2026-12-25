import { useMemo } from 'react';
import { FaGuitar, FaPlay, FaRecordVinyl, FaUsers } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import Card from 'src/components/ui/Card';
import LibraryTabs from 'src/components/library-tabs';
import logo from 'src/assets/logo.png';
import EmptyState from 'src/components/ui/EmptyState';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';

const ICONS = {
  album: FaRecordVinyl,
  artist: FaUsers,
  genre: FaGuitar,
};

function GroupList({ field, heading, showArtwork = true }) {
  const { tracks } = useLibrary();
  const { playAt } = useMusicPlayer();
  const Icon = ICONS[field] || FaRecordVinyl;

  const groups = useMemo(() => {
    const grouped = (tracks || []).reduce((accumulator, track) => {
      const key = track[field] || 'Unknown';
      accumulator[key] = [...(accumulator[key] || []), track];
      return accumulator;
    }, {});

    return Object.keys(grouped)
      .sort((a, b) => a.localeCompare(b))
      .map(name => ({ name, items: grouped[name] }));
  }, [tracks, field]);

  return (
    <>
    <LibraryTabs />
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
          <Icon size={18} />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-white">{heading}</h1>
          <p className="text-xs text-slate-500">Grouped from your library</p>
        </div>
        <span className="ml-auto rounded-full bg-ink-800 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-ink-700">
          {groups.length}
        </span>
      </div>

      {groups.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map(({ name, items }) => (
            <div
              key={name}
              className="group relative overflow-hidden rounded-xl border border-ink-800 bg-ink-900 p-3 transition duration-150 hover:border-ink-600 hover:bg-ink-850"
            >
              <div className="flex items-center gap-3 pr-8">
                {showArtwork ? (
                  <img
                    className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-ink-700"
                    src={items[0]?.artwork || logo}
                    alt=""
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-brand-300 ring-1 ring-ink-700">
                    <Icon size={22} />
                  </div>
                )}
                <div className="min-w-0">
                  <Link
                    to={`/search/${field}/${encodeURIComponent(name)}`}
                    className="block truncate text-sm font-medium text-slate-100 transition hover:text-white"
                  >
                    {name}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {items[0]?.artist && field !== 'artist' ? `${items[0].artist} · ` : ''}
                    {items.length} song{items.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => playAt(0, items)}
                aria-label={`Play ${name}`}
                title={`Play ${name}`}
                className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-slate-200 ring-1 ring-ink-600 transition hover:bg-white hover:text-black focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
              >
                <FaPlay size={13} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Icon}
          title={`No ${heading.toLowerCase()} yet`}
          description="Add music from cloud storage to see your collection here."
        />
      )}
    </Card>
    </>
  );
}

export default GroupList;
