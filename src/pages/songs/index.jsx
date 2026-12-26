import { useCallback, useMemo, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { FaGoogleDrive, FaHeart, FaMusic, FaRegHeart, FaSearch, FaTrash } from 'react-icons/fa';
import { MdGridView, MdViewList } from 'react-icons/md';
import MusicItem from './music-item';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import LibraryTabs from 'src/components/library-tabs';
import SongCard from 'src/components/songs/song-card';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useToast } from 'src/context/toast';
import { useConfirm } from 'src/shared/confirm';
import { titleCase } from 'src/utils';

const SORTS = {
  title: { label: 'Title', compare: (a, b) => String(a.title).localeCompare(String(b.title)) },
  artist: { label: 'Artist', compare: (a, b) => String(a.artist).localeCompare(String(b.artist)) },
  album: { label: 'Album', compare: (a, b) => String(a.album).localeCompare(String(b.album)) },
  added: { label: 'Recently added', compare: (a, b) => (b.dateAdded || 0) - (a.dateAdded || 0) },
};

const matchesSearch = (track, term) => [track.title, track.artist, track.album, track.genre, track.fileName]
  .some(value => String(value || '').toLowerCase().includes(term));

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function MusicList() {
  const { key, value } = useParams();
  const { openImport } = useOutletContext() || {};
  const { tracks, playlists, removeTracks, toggleFavorite, addToPlaylist } = useLibrary();
  const { playAt, enqueue } = useMusicPlayer();
  const confirm = useConfirm();
  const toast = useToast();

  const [view, setView] = useState('list');
  const [sort, setSort] = useState('title');
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const musics = useMemo(() => {
    const term = search.trim().toLowerCase();

    const filtered = tracks.filter(track => {
      if (key && value && String(track[key] || '').toLowerCase() !== String(value).toLowerCase()) return false;
      if (favoritesOnly && !track.favorite) return false;
      if (term && !matchesSearch(track, term)) return false;
      return true;
    });

    return filtered.sort(SORTS[sort].compare);
  }, [tracks, key, value, search, favoritesOnly, sort]);

  const visibleSelected = musics.filter(item => selectedIds.has(item.id));
  const allSelected = musics.length > 0 && visibleSelected.length === musics.length;

  const toggleSelect = useCallback(item => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  }, []);

  const toggleSelectAll = () => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      musics.forEach(item => {
        if (allSelected) next.delete(item.id);
        else next.add(item.id);
      });
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const removeFromLibrary = async ids => {
    const count = ids.length;
    const confirmed = await confirm({
      title: count === 1 ? 'Remove song' : `Remove ${count} songs`,
      confirmation: `Remove ${plural(count, 'song')} from your library? The files stay in cloud storage.`,
      confirmButtonText: 'Remove',
    });
    if (!confirmed) return;

    try {
      await removeTracks(ids);
      setSelectedIds(previous => {
        const next = new Set(previous);
        ids.forEach(id => next.delete(id));
        return next;
      });
      toast?.success(`${plural(count, 'song')} removed from library`);
    } catch (error) {
      toast?.error(error.message || 'Could not remove the songs');
    }
  };

  const addSelectedToPlaylist = async playlistId => {
    const ids = visibleSelected.map(item => item.id);
    if (!playlistId || !ids.length) return;

    try {
      await addToPlaylist(playlistId, ids);
      const name = playlists.find(list => list.id === playlistId)?.name || 'playlist';
      toast?.success(`Added ${plural(ids.length, 'song')} to ${name}`);
    } catch (error) {
      toast?.error(error.message || 'Could not update the playlist');
    }
  };

  const heading = key && value ? `${titleCase(key)}: ${value}` : 'Your Library';

  const onPlayAt = (index) => playAt(index, musics);

  const onFavorite = item => {
    toggleFavorite(item.id).catch(error => toast?.error(error.message || 'Could not update favorite'));
  };

  return (
    <>
      <LibraryTabs />
      <Card className="p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
            <FaMusic size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-white">{heading}</h1>
            <p className="text-xs text-slate-500">{plural(musics.length, 'song')} · stored as references to cloud files</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {openImport ? (
              <Button size="sm" onClick={openImport}>
                <FaGoogleDrive size={14} />
                Add music
              </Button>
            ) : null}
          </div>
        </div>

        {tracks.length ? (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={12} />
                <input
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search your library"
                  aria-label="Search your library"
                  className="w-full rounded-xl border border-ink-700 bg-ink-950 py-2 pl-8 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-slate-400"
                />
              </div>
              <select
                value={sort}
                onChange={event => setSort(event.target.value)}
                aria-label="Sort songs"
                className="rounded-xl bg-ink-800 px-3 py-2 text-xs text-slate-200 ring-1 ring-ink-700 outline-none"
              >
                {Object.entries(SORTS).map(([id, option]) => (
                  <option key={id} value={id}>Sort: {option.label}</option>
                ))}
              </select>
              <Button
                size="sm"
                variant={favoritesOnly ? 'primary' : 'outline'}
                onClick={() => setFavoritesOnly(previous => !previous)}
                aria-pressed={favoritesOnly}
              >
                {favoritesOnly ? <FaHeart size={12} /> : <FaRegHeart size={12} />}
                Favorites
              </Button>
              <div className="ml-auto flex items-center gap-1 rounded-xl bg-ink-800 p-1 ring-1 ring-ink-700">
                <button
                  type="button"
                  onClick={() => setView('list')}
                  aria-pressed={view === 'list'}
                  aria-label="List view"
                  className={`flex h-7 w-8 items-center justify-center rounded-lg ${view === 'list' ? 'bg-white text-black' : 'text-slate-400 hover:text-white'}`}
                >
                  <MdViewList size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => setView('grid')}
                  aria-pressed={view === 'grid'}
                  aria-label="Grid view"
                  className={`flex h-7 w-8 items-center justify-center rounded-lg ${view === 'grid' ? 'bg-white text-black' : 'text-slate-400 hover:text-white'}`}
                >
                  <MdGridView size={17} />
                </button>
              </div>
            </div>

            {visibleSelected.length ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-ink-850 px-3 py-2">
                <span className="text-xs font-medium text-slate-200">{visibleSelected.length} selected</span>
                <Button size="sm" variant="outline" onClick={() => enqueue(visibleSelected)}>Add to queue</Button>
                <select
                  value=""
                  onChange={event => addSelectedToPlaylist(event.target.value)}
                  aria-label="Add selected songs to a playlist"
                  disabled={!playlists.length}
                  className="rounded-lg bg-ink-800 px-2 py-1.5 text-xs text-slate-200 ring-1 ring-ink-600 outline-none disabled:opacity-50"
                >
                  <option value="">{playlists.length ? 'Add to playlist…' : 'No playlists yet'}</option>
                  {playlists.map(list => (
                    <option key={list.id} value={list.id}>{list.name}</option>
                  ))}
                </select>
                <Button size="sm" variant="danger" onClick={() => removeFromLibrary(visibleSelected.map(item => item.id))}>
                  <FaTrash size={11} />
                  Remove from library
                </Button>
                <button type="button" onClick={clearSelection} className="ml-auto text-xs text-slate-400 hover:text-white">
                  Clear selection
                </button>
              </div>
            ) : null}

            {musics.length ? (
              view === 'list' ? (
                <>
                  <label className="mb-2 flex w-fit cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:text-white">
                    <input
                      type="checkbox"
                      className="h-4 w-4 cursor-pointer rounded border-ink-600 bg-ink-800 accent-brand-red"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                    />
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </label>
                  <div className="flex flex-col gap-0.5">
                    {musics.map((item, index) => (
                      <MusicItem
                        key={item.id}
                        index={index}
                        item={item}
                        onSelect={() => onPlayAt(index)}
                        onRemove={() => removeFromLibrary([item.id])}
                        selectable
                        selected={selectedIds.has(item.id)}
                        onToggleSelect={toggleSelect}
                        onToggleFavorite={onFavorite}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {musics.map((item, index) => (
                    <SongCard
                      key={item.id}
                      song={item}
                      onPlay={() => onPlayAt(index)}
                      onToggleFavorite={onFavorite}
                    />
                  ))}
                </div>
              )
            ) : (
              <EmptyState
                icon={FaSearch}
                title="No songs match"
                description="Try a different search or clear the filters."
              />
            )}
          </>
        ) : (
          <EmptyState
            icon={FaGoogleDrive}
            title="Your library is empty"
            description="Connect Google Drive and pick the audio files you want. Songs are added as references, so nothing is uploaded."
            action={openImport ? <Button onClick={openImport}>Add music from Google Drive</Button> : null}
          />
        )}
      </Card>
    </>
  );
}

export default MusicList;
