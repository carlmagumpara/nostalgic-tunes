<<<<<<< HEAD
import { useState } from 'react';
=======
<<<<<<< Updated upstream
<<<<<<< Updated upstream
import { useState } from 'react';
<<<<<<< HEAD
import { useAuth0 } from '@auth0/auth0-react';
=======
=======
=======
>>>>>>> Stashed changes
import { useMemo, useState } from 'react';
>>>>>>> 74ce26e (conflict fixed)
import { useAuth } from 'src/context/auth';
import { useAuth0 } from '@auth0/auth0-react';
import { useMemo, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  FaGuitar,
  FaHdd,
  FaMusic,
  FaRecordVinyl,
  FaSignOutAlt,
  FaUpload,
  FaUsers,
} from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import { useLibrary } from 'src/context/library';
import { MusicPlayerProvider } from 'src/context/music-player';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import Modal from 'src/components/ui/Modal';
import { formatBytes } from 'src/utils/audio';
import LogoLoader from 'src/shared/logo-loader';
import MusicUploader from 'src/pages/songs/music-uploader';

const LINKS = [
  { to: '/', label: 'All Songs', icon: FaMusic },
  { to: '/albums', label: 'Albums', icon: FaRecordVinyl },
  { to: '/artists', label: 'Artists', icon: FaUsers },
  { to: '/genres', label: 'Genres', icon: FaGuitar },
];

const linkClass = ({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
  isActive
    ? 'bg-ink-800 text-white'
    : 'text-slate-400 hover:bg-ink-900 hover:text-white'
}`;

function Wrapper() {
  const { tracks, loading, error, refresh } = useLibrary();
  const { user, logout } = useAuth();
  const [uploadOpen, setUploadOpen] = useState(false);

  // Total storage consumed by this user across their uploaded tracks.
  const storageUsedBytes = useMemo(
    () => tracks.reduce((total, track) => {
      const size = Number(track?.fileSize);
      return Number.isFinite(size) && size > 0 ? total + size : total;
    }, 0),
    [tracks]
  );

  const mobileLinkClass = ({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
    isActive ? 'bg-ink-800 text-white' : 'text-slate-400 hover:text-white'
  }`;

  return (
    <MusicPlayerProvider>
      <div className="min-h-screen bg-ink-950">
        <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-ink-800 bg-ink-950">
          <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
            <Link to="/" className="group flex items-center gap-3">
              <img src={logo} alt="" className="h-9 w-9 rounded-xl object-cover ring-1 ring-ink-700 transition group-hover:ring-slate-300" />
              <span className="text-sm font-semibold tracking-tight text-white sm:text-base">
                Nostalgic <span className="text-brand-300">Tunes</span>
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 rounded-full border border-ink-800 bg-ink-900 px-3 py-1.5 text-xs text-slate-400 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                {tracks.length} song{tracks.length === 1 ? '' : 's'}
              </span>
              <span
                className="hidden items-center gap-2 rounded-full border border-ink-800 bg-ink-900 px-3 py-1.5 text-xs text-slate-400 sm:flex"
                title={`Storage consumed: ${formatBytes(storageUsedBytes)}`}
              >
                <FaHdd size={12} className="text-slate-300" />
                {formatBytes(storageUsedBytes)} used
              </span>
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <FaUpload size={14} />
                <span className="hidden sm:inline">Upload</span>
              </Button>
              {user ? (
                <span
                  className="hidden max-w-[10rem] truncate rounded-full border border-ink-800 bg-ink-900 px-3 py-1.5 text-xs text-slate-400 md:inline"
                  title={user.email || user.name || ''}
                >
                  {user.name || user.email || user.nickname || 'Signed in'}
                </span>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                onClick={() => logout()}
                title="Sign out"
              >
                <FaSignOutAlt size={14} />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        <nav className="nt-scrollbar fixed inset-x-0 top-16 z-30 flex h-14 items-center gap-1 overflow-x-auto border-b border-ink-800 bg-ink-950 px-3 lg:hidden">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={mobileLinkClass}>
              <Icon size={14} /> {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex pt-16">
          <aside className="nt-scrollbar sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r border-ink-800 px-4 py-6 pb-36 lg:flex">
            <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Library</p>
            <nav className="flex flex-col gap-1">
              {LINKS.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'} className={linkClass}>
                  <Icon size={16} /> {label}
                </NavLink>
              ))}
            </nav>
            <Card className="mt-auto rounded-xl p-4">
              <p className="text-xs font-medium text-slate-300">Your collection</p>
              <p className="mt-1 text-2xl font-semibold text-white">{tracks.length}</p>
              <p className="text-xs text-slate-500">
                {tracks.length === 1 ? 'song' : 'songs'} stored in Vercel Blob
              </p>
            </Card>
          </aside>

          <main className="min-w-0 flex-1 px-4 pb-44 pt-[4.5rem] sm:px-6 lg:px-8 lg:pb-40 lg:pt-8">
            <div className="mx-auto max-w-6xl">
              {loading ? <LogoLoader /> : null}
              {!loading && error ? (
                <Card className="mx-auto max-w-lg p-6 text-center">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-800 text-slate-300">
                    <FaMusic size={22} />
                  </div>
                  <h1 className="text-base font-semibold text-white">Could not load your library</h1>
                  <p className="mt-2 text-sm text-slate-400">{error}</p>
                  <Button className="mt-5" variant="outline" onClick={() => refresh().catch(() => {})}>
                    Try again
                  </Button>
                </Card>
              ) : null}
              {!loading && !error ? <Outlet /> : null}
            </div>
          </main>
        </div>

        <Modal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          title="Upload music"
          size="xl"
        >
          <MusicUploader handleClose={() => setUploadOpen(false)} />
        </Modal>
      </div>
    </MusicPlayerProvider>
  );
}

export default Wrapper;
