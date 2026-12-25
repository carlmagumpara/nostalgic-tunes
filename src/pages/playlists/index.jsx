import { useMemo, useState } from 'react';
import { FaListUl, FaPlus } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import NameDialog from 'src/components/playlists/name-dialog';
import logo from 'src/assets/logo.png';
import { useLibrary } from 'src/context/library';
import { useToast } from 'src/context/toast';

function Playlists() {
  const { tracks, playlists, createPlaylist } = useLibrary();
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  const byId = useMemo(() => new Map(tracks.map(track => [track.id, track])), [tracks]);

  const create = async name => {
    try {
      await createPlaylist(name);
      setCreating(false);
      toast?.success('Playlist created');
    } catch (error) {
      toast?.error(error.message || 'Could not create the playlist');
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
          <FaListUl size={18} />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-white">Playlists</h1>
          <p className="text-xs text-slate-500">Playlists reference songs in your library, not copies of the audio</p>
        </div>
        <div className="ml-auto">
          <Button size="sm" onClick={() => setCreating(true)}>
            <FaPlus size={12} />
            New playlist
          </Button>
        </div>
      </div>

      {playlists.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {playlists.map(list => {
            const members = list.trackIds.map(id => byId.get(id)).filter(Boolean);
            return (
              <Link
                key={list.id}
                to={`/playlists/${list.id}`}
                className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-900 p-3 transition hover:border-ink-600 hover:bg-ink-850"
              >
                <img
                  src={members[0]?.artwork || logo}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-ink-700"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{list.name}</p>
                  <p className="text-xs text-slate-500">{members.length} song{members.length === 1 ? '' : 's'}</p>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={FaListUl}
          title="No playlists yet"
          description="Create a playlist, then add songs from your library."
          action={<Button size="sm" onClick={() => setCreating(true)}>Create a playlist</Button>}
        />
      )}

      <NameDialog
        open={creating}
        title="New playlist"
        confirmLabel="Create"
        onSubmit={create}
        onClose={() => setCreating(false)}
      />
    </Card>
  );
}

export default Playlists;
