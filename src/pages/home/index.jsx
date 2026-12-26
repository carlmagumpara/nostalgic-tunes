import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { FaCloud, FaGoogleDrive, FaListUl, FaSearch } from 'react-icons/fa';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import EmptyState from 'src/components/ui/EmptyState';
import Shelf from 'src/components/ui/Shelf';
import SongCard from 'src/components/songs/song-card';
import MusicItem from 'src/pages/songs/music-item';
import logo from 'src/assets/logo.png';
import { useCloud } from 'src/context/cloud';
import { useLibrary } from 'src/context/library';
import { useMusicPlayer } from 'src/context/music-player';
import { PROVIDERS } from 'src/providers/registry';

const SECTION_SIZE = 12;

const Section = ({ title, action, children }) => (
  <section className="mb-12">
    <div className="mb-5 flex items-end justify-between gap-3">
      <h2 className="min-w-0 text-2xl font-extrabold tracking-tight text-white">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const SeeAll = ({ to }) => (
  <Link to={to} className="shrink-0 text-sm font-semibold text-slate-400 transition hover:text-white">See all</Link>
);

function Home() {
  const { openImport } = useOutletContext() || {};
  const { tracks, playlists } = useLibrary();
  const cloud = useCloud();
  const { playAt } = useMusicPlayer();
  const [term, setTerm] = useState('');

  const recentlyPlayed = useMemo(
    () => tracks.filter(track => track.lastPlayedAt).sort((a, b) => b.lastPlayedAt - a.lastPlayedAt).slice(0, SECTION_SIZE),
    [tracks]
  );

  const recentlyAdded = useMemo(
    () => [...tracks].sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0)).slice(0, SECTION_SIZE),
    [tracks]
  );

  const results = useMemo(() => {
    const query = term.trim().toLowerCase();
    if (!query) return [];
    return tracks
      .filter(track => [track.title, track.artist, track.album, track.genre]
        .some(value => String(value || '').toLowerCase().includes(query)))
      .slice(0, 20);
  }, [tracks, term]);

  const playFrom = (list, song) => {
    const index = list.findIndex(item => item.id === song.id);
    if (index >= 0) playAt(index, list);
  };

  const providerStatus = id => {
    const connection = cloud?.providers?.[id];
    if (!connection) return 'Coming soon';
    if (!connection.configured) return 'Not configured';
    return connection.connected ? (connection.sessionActive ? 'Connected' : 'Reconnect to play') : 'Not connected';
  };

  if (!tracks.length) {
    return (
      <Card className="p-4 sm:p-6">
        <div className="mb-6">
          <p className="text-xs font-medium text-slate-400">Welcome</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Nostalgic Tunes</h1>
        </div>
        <EmptyState
          icon={FaCloud}
          title="Add music from your cloud storage"
          description="Connect Google Drive, choose the audio files you want, and listen right away. Nothing is uploaded to this app."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openImport} disabled={!openImport}>
                <FaGoogleDrive size={14} />
                Connect Cloud Storage
              </Button>
              <Link to="/cloud" className="inline-flex items-center rounded-xl px-4 py-2.5 text-sm text-slate-300 ring-1 ring-ink-600 transition hover:bg-ink-800 hover:text-white">
                View providers
              </Link>
            </div>
          )}
        />
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img src={logo} alt="" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-ink-700" />
          <div>
            <p className="text-sm font-medium text-slate-400">Welcome back</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">Your music</h1>
            <p className="mt-1 text-sm text-slate-500">
              {tracks.length} song{tracks.length === 1 ? '' : 's'} · {playlists.length} playlist{playlists.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        {openImport ? (
          <Button size="sm" onClick={openImport}>
            <FaGoogleDrive size={14} />
            Add music
          </Button>
        ) : null}
      </div>

      <div className="relative mb-10">
        <FaSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={13} />
        <input
          type="search"
          value={term}
          onChange={event => setTerm(event.target.value)}
          placeholder="Search songs, albums, artists, genres"
          aria-label="Search your library"
          className="w-full rounded-full border border-ink-700 bg-ink-900 py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-slate-400"
        />
      </div>

      {term.trim() ? (
        <Section title={`Results (${results.length})`}>
          {results.length ? (
            <div className="flex flex-col gap-0.5">
              {results.map((item, index) => (
                <MusicItem key={item.id} index={index} item={item} onSelect={() => playFrom(results, item)} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No songs match &ldquo;{term.trim()}&rdquo;.</p>
          )}
        </Section>
      ) : (
        <>
          {recentlyPlayed.length ? (
            <Section title="Recently played" action={<SeeAll to="/recent" />}>
              <Shelf>
                {recentlyPlayed.map(song => (
                  <SongCard key={song.id} song={song} onPlay={() => playFrom(recentlyPlayed, song)} />
                ))}
              </Shelf>
            </Section>
          ) : null}

          <Section title="Recently added" action={<SeeAll to="/library" />}>
            <Shelf>
              {recentlyAdded.map(song => (
                <SongCard key={song.id} song={song} onPlay={() => playFrom(recentlyAdded, song)} />
              ))}
            </Shelf>
          </Section>

          <Section title="Playlists" action={<SeeAll to="/playlists" />}>
            {playlists.length ? (
              <Shelf>
                {playlists.map(list => (
                  <Link key={list.id} to={`/playlists/${list.id}`} className="group flex min-w-0 flex-col gap-3">
                    <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-gradient-to-br from-ink-700 to-ink-900 ring-1 ring-ink-700 transition group-hover:ring-ink-600">
                      <FaListUl className="text-slate-300" size={28} />
                    </div>
                    <div className="min-w-0 px-0.5">
                      <p className="truncate text-sm font-semibold text-slate-100">{list.name}</p>
                      <p className="text-xs text-slate-400">{list.trackIds.length} songs</p>
                    </div>
                  </Link>
                ))}
              </Shelf>
            ) : (
              <p className="text-sm text-slate-500">No playlists yet. Create one from the Playlists page.</p>
            )}
          </Section>

          <Section title="Cloud storage">
            <div className="grid gap-3 sm:grid-cols-3">
              {PROVIDERS.map(provider => (
                <Link
                  key={provider.id}
                  to="/cloud"
                  className="flex items-center justify-between gap-3 rounded-2xl bg-ink-900 p-5 transition hover:bg-ink-800"
                >
                  <span className="text-sm font-semibold text-slate-100">{provider.name}</span>
                  <span className="text-xs text-slate-400">{providerStatus(provider.id)}</span>
                </Link>
              ))}
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

export default Home;
