import { Button } from 'react-bootstrap';
import Playlist from 'src/pages/songs/playlist';
import { useMusicPlayer } from 'src/context/music-player';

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
      <div className="d-flex justify-content-between align-items-center mb-3">
        <span className="text-secondary small">{playlist.length} track{playlist.length === 1 ? '' : 's'}</span>
        <Button variant="link" size="sm" onClick={clearQueue} disabled={!playlist.length}>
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
        <p className="text-secondary">Your queue is empty. Pick a song from your library.</p>
      )}
    </>
  );
};

export default Queue;
