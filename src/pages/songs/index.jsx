import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FaMusic, FaTrash } from 'react-icons/fa';
import MusicItem from './music-item';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useToast } from 'src/context/toast';
import { useConfirm } from 'src/shared/confirm';
import { titleCase } from 'src/utils';

function MusicList() {
  const { key, value } = useParams();
  const { tracks, removeTrack, removeTracks } = useLibrary();
  const { playAt } = useMusicPlayer();
  const confirm = useConfirm();
  const toast = useToast();
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const musics = useMemo(() => {
    const filtered = key && value
      ? tracks.filter(track =>
          String(track[key] || '').toLowerCase() === String(value).toLowerCase()
        )
      : tracks;

    return [...filtered].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }, [tracks, key, value]);

  const onSelect = (item, index) => playAt(index, musics);

  const toggleSelect = useCallback(item => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
      return next;
    });
  }, []);

  const selectedCount = useMemo(
    () => musics.reduce((count, item) => count + (selectedIds.has(item.id) ? 1 : 0), 0),
    [musics, selectedIds]
  );
  const allSelected = musics.length > 0 && selectedCount === musics.length;
  const someSelected = selectedCount > 0 && !allSelected;

  const toggleSelectAll = () => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      musics.forEach(item => {
        if (allSelected) next.delete(item.id); else next.add(item.id);
      });
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const onDelete = async item => {
    const confirmed = await confirm({
      title: 'Delete song',
      confirmation: `Delete "${item.title}" from your library? This cannot be undone.`,
      confirmButtonText: 'Delete',
    });

    if (!confirmed) return;

    try {
      await removeTrack(item.id);
      toast?.success('Song deleted');
    } catch (error) {
      toast?.error(error.message || 'Could not delete the song');
    }
  };

  const onDeleteSelected = async () => {
    const ids = musics.filter(item => selectedIds.has(item.id)).map(item => item.id);
    if (!ids.length) return;

    const confirmed = await confirm({
      title: `Delete ${ids.length} song${ids.length === 1 ? '' : 's'}`,
      confirmation: `Delete ${ids.length} selected song${ids.length === 1 ? '' : 's'} from your library? This cannot be undone.`,
      confirmButtonText: 'Delete',
    });

    if (!confirmed) return;

    try {
      await removeTracks(ids);
      clearSelection();
      toast?.success(`${ids.length} song${ids.length === 1 ? '' : 's'} deleted`);
    } catch (error) {
      toast?.error(error.message || 'Could not delete the songs');
    }
  };

  const heading = key && value ? `${titleCase(key)}: ${value}` : 'All Songs';

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
          <FaMusic size={18} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-white">{heading}</h1>
          <p className="text-xs text-slate-500">Sorted by title</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
          {musics.length ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition select-none hover:text-white">
              <input
                type="checkbox"
                className="h-4 w-4 cursor-pointer rounded border-ink-600 bg-ink-800 accent-brand-300"
                checked={allSelected}
                ref={element => { if (element) element.indeterminate = someSelected; }}
                onChange={toggleSelectAll}
              />
              <span>{allSelected ? 'Deselect all' : 'Select all'}</span>
            </label>
          ) : null}
          <span className="rounded-full bg-ink-800 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-ink-700">
            {musics.length} song{musics.length === 1 ? '' : 's'}
          </span>
          {selectedCount > 0 ? (
            <Button variant="danger" size="sm" onClick={onDeleteSelected}>
              <FaTrash size={13} />
              Delete {selectedCount}
            </Button>
          ) : null}
        </div>
      </div>

      {musics.length ? (
        <div className="flex flex-col gap-0.5">
          {musics.map((item, index) => (
            <MusicItem
              key={item.id}
              index={index}
              item={item}
              onSelect={onSelect}
              onRemove={() => onDelete(item)}
              selectable
              selected={selectedIds.has(item.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FaMusic}
          title="No songs found"
          description="Upload a track to start building your library."
        />
      )}
    </Card>
  );
}

export default MusicList;
