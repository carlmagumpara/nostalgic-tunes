import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { FaMusic } from 'react-icons/fa';
import MusicItem from './music-item';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useToast } from 'src/context/toast';
import { useConfirm } from 'src/shared/confirm';
import { titleCase } from 'src/utils';

function MusicList() {
  const { key, value } = useParams();
  const { tracks, removeTrack } = useLibrary();
  const { playAt } = useMusicPlayer();
  const confirm = useConfirm();
  const toast = useToast();

  const musics = useMemo(() => {
    const filtered = key && value
      ? tracks.filter(track =>
          String(track[key] || '').toLowerCase() === String(value).toLowerCase()
        )
      : tracks;

    return [...filtered].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }, [tracks, key, value]);

  const onSelect = (item, index) => playAt(index, musics);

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

  const heading = key && value ? `${titleCase(key)}: ${value}` : 'All Songs';

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/20">
          <FaMusic size={18} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-white">{heading}</h1>
          <p className="text-xs text-slate-500">Sorted by title</p>
        </div>
        <span className="ml-auto rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-white/10">
          {musics.length} song{musics.length === 1 ? '' : 's'}
        </span>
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
