import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  FaCloud,
  FaCog,
  FaGoogleDrive,
  FaHeart,
  FaHistory,
  FaHome,
  FaListUl,
  FaMusic,
} from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import { useLibrary } from 'src/context/library';
import { MusicPlayerProvider } from 'src/context/music-player';
import { useCloud } from 'src/context/cloud';
import { SiDropbox, SiGoogledrive, SiMicrosoftonedrive } from 'react-icons/si';
import { PROVIDERS } from 'src/providers/registry';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import CloudBrowser from 'src/components/cloud/cloud-browser';
import LogoLoader from 'src/shared/logo-loader';

const LINKS = [
  { to: '/', label: 'Home', icon: FaHome, end: true },
  { to: '/library', label: 'Your Library', shortLabel: 'Library', icon: FaMusic },
  { to: '/playlists', label: 'Playlists', icon: FaListUl },
  { to: '/favorites', label: 'Favorites', icon: FaHeart },
  { to: '/recent', label: 'Recently Played', shortLabel: 'Recent', icon: FaHistory },
  { to: '/cloud', label: 'Cloud Storage', shortLabel: 'Cloud', icon: FaCloud },
  { to: '/settings', label: 'Settings', icon: FaCog },
];

const PROVIDER_LOGOS = {
  'google-drive': SiGoogledrive,
  dropbox: SiDropbox,
  onedrive: SiMicrosoftonedrive,
};

const linkClass = ({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
  isActive
    ? 'bg-ink-800 text-white'
    : 'text-slate-400 hover:bg-ink-900 hover:text-white'
}`;

const mobileLinkClass = ({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
  isActive ? 'bg-ink-800 text-white' : 'text-slate-400 hover:text-white'
}`;

function Wrapper() {
  const { tracks, loading, error } = useLibrary();
  const cloud = useCloud();
  const [importOpen, setImportOpen] = useState(false);

  const openImport = () => setImportOpen(true);
  const closeImport = () => setImportOpen(false);

  return (
    <MusicPlayerProvider>
      <div className="min-h-screen bg-ink-950">
        <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-ink-800 bg-ink-950">
          <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
            <Link to="/" className="group flex items-center gap-3">
              <img src={logo} alt="" className="h-9 w-9 rounded-xl object-cover ring-1 ring-ink-700 transition group-hover:ring-slate-300" />
              <span className="text-sm font-semibold tracking-tight text-white sm:text-base">
                Nostalgic <span className="text-brand-red">Tunes</span>
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 rounded-full border border-ink-800 bg-ink-900 px-3 py-1.5 text-xs text-slate-400 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                {tracks.length} song{tracks.length === 1 ? '' : 's'}
              </span>
              {PROVIDERS.map(provider => {
                const Logo = PROVIDER_LOGOS[provider.id];
                const connection = cloud?.providers?.[provider.id];
                const connected = Boolean(connection?.connected);
                const label = connected
                  ? (connection.sessionActive ? `${provider.name} connected` : `Reconnect ${provider.name}`)
                  : `${provider.name} not connected`;
                return (
                  <span
                    key={provider.id}
                    role="status"
                    aria-label={label}
                    title={label}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border bg-ink-900 transition ${
                      connected && connection.sessionActive ? 'border-emerald-500/60 text-emerald-400' : 'border-ink-800 text-slate-600'
                    }`}
                  >
                    {Logo ? <Logo size={15} /> : null}
                  </span>
                );
              })}
              <Button size="sm" onClick={openImport}>
                <FaGoogleDrive size={14} />
                <span className="hidden sm:inline">Add music</span>
              </Button>
            </div>
          </div>
        </header>

        <nav className="nt-scrollbar fixed inset-x-0 top-16 z-30 flex h-14 items-center gap-1 overflow-x-auto border-b border-ink-800 bg-ink-950 px-3 lg:hidden">
          {LINKS.map(({ to, label, shortLabel, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={mobileLinkClass}>
              <Icon size={14} /> {shortLabel || label}
            </NavLink>
          ))}
        </nav>

        <div className="flex pt-16">
          <aside className="nt-scrollbar sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r border-ink-800 px-4 py-6 pb-36 lg:flex">
            <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Library</p>
            <nav className="flex flex-col gap-1">
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={linkClass}>
                  <Icon size={16} /> {label}
                </NavLink>
              ))}
            </nav>
            <Card className="mt-auto rounded-xl p-4">
              <p className="text-xs font-medium text-slate-300">Your collection</p>
              <p className="mt-1 text-2xl font-semibold text-white">{tracks.length}</p>
              <p className="text-xs text-slate-500">
                {tracks.length === 1 ? 'song' : 'songs'} from cloud storage
              </p>
            </Card>
          </aside>

          <main className="min-w-0 flex-1 px-4 pb-44 pt-[4.5rem] sm:px-6 lg:px-8 lg:pb-40 lg:pt-8">
            <div className="mx-auto max-w-6xl">
              {loading ? <LogoLoader /> : null}
              {!loading && error ? (
                <Card className="mx-auto max-w-lg p-6 text-center">
                  <h1 className="text-base font-semibold text-white">Could not open your library</h1>
                  <p className="mt-2 text-sm text-slate-400">{error}</p>
                  <Button className="mt-5" variant="outline" onClick={() => window.location.reload()}>
                    Reload
                  </Button>
                </Card>
              ) : null}
              {!loading && !error ? <Outlet context={{ openImport }} /> : null}
            </div>
          </main>
        </div>

        <CloudBrowser open={importOpen} onClose={closeImport} />
      </div>
    </MusicPlayerProvider>
  );
}

export default Wrapper;
