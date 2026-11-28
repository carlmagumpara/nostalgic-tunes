import Button from 'src/components/ui/Button';
import EmptyState from 'src/components/ui/EmptyState';
import Playlist from 'src/pages/songs/playlist';
import { useMusicPlayer } from 'src/context/music-player';
import { FaListUl } from 'react-icons/fa';

const Queue = () => {
  const {
    playlist,
    currentTrack,
    setPlaylist,
    setCurrentIndex,
    clearQueue,
    removeFromQueue,
  } = useMusicPlayer();

  const handleReorder = updated => {
    setPlaylist(updated);

    const index = updated.findIndex(track => track.id === currentTrack?.id);
    if (index >= 0) setCurrentIndex(index);
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">
          {playlist.length} track{playlist.length === 1 ? '' : 's'}
        </span>
        <Button variant="ghost" size="sm" onClick={clearQueue} disabled={!playlist.length}>
          Clear queue
        </Button>
      </div>
      {playlist.length ? (
        <Playlist
          data={playlist}
          onIndexChanged={handleReorder}
          onRemove={removeFromQueue}
        />
      ) : (
        <EmptyState
          icon={FaListUl}
          title="Your queue is empty"
          description="Pick a song from your library to start listening."
        />
      )}
    </>
  );
};

export default Queue;
