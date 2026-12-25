import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import MusicItem from 'src/pages/songs/music-item';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useToast } from 'src/context/toast';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Shared list page for Favorites and Recently Played. */
const TrackListPage = ({ icon: Icon, title, description, tracks, emptyTitle, emptyDescription }) => {
  const { toggleFavorite } = useLibrary();
  const { playAt, enqueue } = useMusicPlayer();
  const toast = useToast();

  const onFavorite = item => {
    toggleFavorite(item.id).catch(error => toast?.error(error.message || 'Could not update favorite'));
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
          <Icon size={18} />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-white">{title}</h1>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        {tracks.length ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink-800 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-ink-700">
              {plural(tracks.length, 'song')}
            </span>
            <Button size="sm" onClick={() => playAt(0, tracks)}>Play all</Button>
            <Button size="sm" variant="outline" onClick={() => enqueue(tracks)}>Add to queue</Button>
          </div>
        ) : null}
      </div>

      {tracks.length ? (
        <div className="flex flex-col gap-0.5">
          {tracks.map((item, index) => (
            <MusicItem
              key={item.id}
              index={index}
              item={item}
              onSelect={() => playAt(index, tracks)}
              onToggleFavorite={onFavorite}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={Icon} title={emptyTitle} description={emptyDescription} />
      )}
    </Card>
  );
};

export default TrackListPage;
