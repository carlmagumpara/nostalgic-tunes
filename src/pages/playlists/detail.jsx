import { useMemo, useState } from 'react';
import { FaListUl, FaPause, FaPen, FaPlay, FaRandom, FaTrash } from 'react-icons/fa';
import { Link, useParams } from 'react-router-dom';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import NameDialog from 'src/components/playlists/name-dialog';
import Playlist from 'src/pages/songs/playlist';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { useConfirm } from 'src/shared/confirm';
import { useToast } from 'src/context/toast';

function PlaylistDetail() {
  const { id } = useParams();
  const { tracks, playlists, renamePlaylist, deletePlaylist, reorderPlaylist, removeFromPlaylist } = useLibrary();
  const { playAt, enqueue, currentTrack, isPlaying, togglePlay } = useMusicPlayer();
  const confirm = useConfirm();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);

  const list = playlists.find(item => item.id === id);

  const members = useMemo(() => {
    if (!list) return [];
    const byId = new Map(tracks.map(track => [track.id, track]));
    return list.trackIds.map(trackId => byId.get(trackId)).filter(Boolean);
  }, [list, tracks]);

  if (!list) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={FaListUl}
          title="Playlist not found"
          description="It may have been deleted."
          action={<Link className="text-sm text-white underline" to="/playlists">Back to playlists</Link>}
        />
      </Card>
    );
  }

  const playingFromHere = members.some(track => track.id === currentTrack?.id);

  const playAll = () => {
    if (playingFromHere) {
      togglePlay();
      return;
    }
    if (members.length) playAt(0, members);
  };

  const shufflePlay = () => {
    if (!members.length) return;
    playAt(Math.floor(Math.random() * members.length), members);
  };

  const onReorder = updated => {
    reorderPlaylist(list.id, updated.map(track => track.id)).catch(error => {
      toast?.error(error.message || 'Could not save the new order');
    });
  };

  const onRemoveTrack = async trackId => {
    try {
      await removeFromPlaylist(list.id, trackId);
    } catch (error) {
      toast?.error(error.message || 'Could not remove the song');
    }
  };

  const onDelete = async () => {
    const confirmed = await confirm({
      title: 'Delete playlist',
      confirmation: `Delete "${list.name}"? Songs stay in your library.`,
      confirmButtonText: 'Delete',
    });
    if (!confirmed) return;

    try {
      await deletePlaylist(list.id);
      toast?.success('Playlist deleted');
    } catch (error) {
      toast?.error(error.message || 'Could not delete the playlist');
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link to="/playlists" className="text-xs text-slate-500 transition hover:text-white">Playlists</Link>
          <h1 className="truncate text-lg font-semibold text-white">{list.name}</h1>
          <p className="text-xs text-slate-500">{members.length} song{members.length === 1 ? '' : 's'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={playAll} disabled={!members.length}>
            {playingFromHere && isPlaying ? <FaPause size={12} /> : <FaPlay size={12} />}
            {playingFromHere ? (isPlaying ? 'Pause' : 'Resume') : 'Play all'}
          </Button>
          <Button size="sm" variant="outline" onClick={shufflePlay} disabled={!members.length}>
            <FaRandom size={12} />
            Shuffle
          </Button>
          <Button size="sm" variant="outline" onClick={() => enqueue(members)} disabled={!members.length}>
            Add to queue
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setRenaming(true)} aria-label="Rename playlist">
            <FaPen size={12} />
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label="Delete playlist">
            <FaTrash size={12} />
          </Button>
        </div>
      </div>

      {members.length ? (
        <>
          <p className="mb-3 text-xs text-slate-500">Drag songs to reorder them.</p>
          <Playlist
            data={members}
            onIndexChanged={onReorder}
            onRemove={onRemoveTrack}
            onPlay={index => playAt(index, members)}
            removeLabel="Remove from playlist"
          />
        </>
      ) : (
        <EmptyState
          icon={FaListUl}
          title="This playlist is empty"
          description="Add songs from your library using the checkboxes on the Library page."
          action={<Link className="text-sm text-white underline" to="/library">Go to library</Link>}
        />
      )}

      <NameDialog
        open={renaming}
        title="Rename playlist"
        initialName={list.name}
        confirmLabel="Save"
        onClose={() => setRenaming(false)}
        onSubmit={async name => {
          try {
            await renamePlaylist(list.id, name);
            setRenaming(false);
          } catch (error) {
            toast?.error(error.message || 'Could not rename the playlist');
          }
        }}
      />
    </Card>
  );
}

export default PlaylistDetail;
