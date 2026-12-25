import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaArrowLeft, FaDropbox, FaFolder, FaGoogleDrive, FaMicrosoft, FaPlay, FaSearch, FaStop } from 'react-icons/fa';
import Button from 'src/components/ui/Button';
import Modal from 'src/components/ui/Modal';
import Spinner from 'src/components/ui/Spinner';
import ProviderBadge from 'src/components/songs/provider-badge';
import { useCloud } from 'src/context/cloud';
import { useLibrary } from 'src/context/library';
import { useToast } from 'src/context/toast';
import { isFolder } from 'src/lib/drive-query';
import { mapLimit } from 'src/lib/concurrency';
import { buildDriveSong } from 'src/lib/import';
import { formatBytes } from 'src/utils/audio';

const LABELS = {
  'google-drive': {
    name: 'Google Drive',
    icon: FaGoogleDrive,
    setupVar: 'VITE_GOOGLE_CLIENT_ID',
    root: { id: 'root', name: 'My Drive' },
    consent: 'Sign in with Google and grant read-only access. The app reads your audio files and never uploads or changes them.',
  },
  dropbox: {
    name: 'Dropbox',
    icon: FaDropbox,
    setupVar: 'VITE_DROPBOX_APP_KEY',
    root: { id: 'root', name: 'Dropbox' },
    consent: 'Sign in with Dropbox and grant read-only access. You will be redirected to Dropbox and back. The app reads your audio files and never uploads or changes them.',
  },
  onedrive: {
    name: 'OneDrive',
    icon: FaMicrosoft,
    setupVar: 'VITE_ONEDRIVE_CLIENT_ID',
    root: { id: 'root', name: 'OneDrive' },
    consent: 'Sign in with Microsoft and grant read-only access. You will be redirected to Microsoft and back. The app reads your audio files and never uploads or changes them.',
  },
};

const RECONNECT_CODES = new Set(['expired', 'not-connected', 'denied', 'auth', 'cancelled', 'blocked']);
const SEARCH_DELAY_MS = 350;
const IMPORT_CONCURRENCY = 3;

const revokePreview = urlRef => {
  if (urlRef.current) {
    URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }
};

const CloudBrowser = ({ open, onClose }) => {
  const cloud = useCloud();
  const [chosen, setChosen] = useState(null);
  const providerId = chosen || Object.keys(LABELS).find(id => cloud.providers[id].connected) || 'google-drive';

  return (
    <ProviderBrowser
      key={providerId}
      providerId={providerId}
      onSwitch={setChosen}
      open={open}
      onClose={onClose}
    />
  );
};

const ProviderBrowser = ({ providerId, onSwitch, open, onClose }) => {
  const cloud = useCloud();
  const { tracks, addSongs } = useLibrary();
  const toast = useToast();
  const labels = LABELS[providerId];
  const current = cloud.providers[providerId];
  const { provider: api, connected, configured, account } = current;
  const Icon = labels.icon;

  const [crumbs, setCrumbs] = useState([labels.root]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState(() => new Map());
  const [preview, setPreview] = useState(null);
  const [previewingId, setPreviewingId] = useState(null);
  const [importing, setImporting] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const previewUrlRef = useRef(null);

  const folderId = crumbs[crumbs.length - 1].id;
  const songIdFor = useCallback(fileId => `${providerId}:${fileId}`, [providerId]);
  const libraryIds = useMemo(() => new Set(tracks.map(track => track.id)), [tracks]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open || !connected) return undefined;

    let active = true;
    setLoading(true);
    setError(null);

    const request = debouncedQuery
      ? api.searchFiles(debouncedQuery)
      : api.listChildren(folderId);

    request
      .then(list => {
        if (active) setFiles(list);
      })
      .catch(err => {
        if (active) {
          setFiles([]);
          setError(err);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, connected, folderId, debouncedQuery, api, reloadKey]);

  // Stop any preview and release its memory when the modal closes or unmounts.
  useEffect(() => {
    if (!open) {
      revokePreview(previewUrlRef);
      setPreview(null);
      setSelected(new Map());
      setQuery('');
      setCrumbs([labels.root]);
    }
  }, [open, labels.root]);

  useEffect(() => () => revokePreview(previewUrlRef), []);

  const visibleFiles = useMemo(() => {
    const byName = (a, b) => String(a.name).localeCompare(String(b.name));
    const folders = files.filter(isFolder).sort(byName);
    const audio = files.filter(file => !isFolder(file)).sort(byName);
    return [...folders, ...audio];
  }, [files]);

  const openFolder = folder => {
    setQuery('');
    setCrumbs(previous => [...previous, { id: folder.id, name: folder.name }]);
  };

  const goToCrumb = index => {
    setQuery('');
    setCrumbs(previous => previous.slice(0, index + 1));
  };

  const toggleSelect = file => {
    setSelected(previous => {
      const next = new Map(previous);
      if (next.has(file.id)) next.delete(file.id);
      else next.set(file.id, file);
      return next;
    });
  };

  const closePreview = () => {
    revokePreview(previewUrlRef);
    setPreview(null);
  };

  const togglePreview = async file => {
    if (preview?.id === file.id) {
      closePreview();
      return;
    }

    closePreview();
    setPreviewingId(file.id);

    try {
      const url = await api.getPlaybackSource(file.id);
      previewUrlRef.current = url;
      setPreview({ id: file.id, name: file.name, url });
    } catch (err) {
      toast?.error(err.message || 'Could not load the preview.');
    } finally {
      setPreviewingId(null);
    }
  };

  const connect = async () => {
    setConnecting(true);
    try {
      await current.connect();
      setReloadKey(key => key + 1);
    } catch (err) {
      toast?.error(err.message || `Could not connect ${labels.name}.`);
    } finally {
      setConnecting(false);
    }
  };

  const reconnect = async () => {
    setConnecting(true);
    try {
      await current.reconnect();
      setReloadKey(key => key + 1);
    } catch (err) {
      setError(err);
    } finally {
      setConnecting(false);
    }
  };

  const importSelected = async () => {
    const picks = [...selected.values()].filter(file => !libraryIds.has(songIdFor(file.id)));
    if (!picks.length) return;

    const songs = [];
    let failure = null;
    setImporting({ done: 0, total: picks.length });

    try {
      await mapLimit(picks, IMPORT_CONCURRENCY, async file => {
        const song = await buildDriveSong({
          drive: api,
          file,
          accountEmail: account?.email || '',
          providerId,
        });
        songs.push(song);
        setImporting({ done: songs.length, total: picks.length });
      });
    } catch (err) {
      failure = err;
    }

    try {
      if (songs.length) {
        await addSongs(songs);
        toast?.success(`${songs.length} song${songs.length === 1 ? '' : 's'} added to your library`);
      }
      if (failure) toast?.error(failure.message || 'Some songs could not be imported.');
      if (!failure) onClose();
      setSelected(new Map());
    } catch (err) {
      toast?.error(err.message || 'Could not save the songs to your library.');
    } finally {
      setImporting(null);
    }
  };

  const selectableFiles = useMemo(
    () => visibleFiles.filter(file => !isFolder(file) && !libraryIds.has(songIdFor(file.id))),
    [visibleFiles, libraryIds, songIdFor]
  );
  const selectableInView = selectableFiles.filter(file => selected.has(file.id)).length;
  const allInViewSelected = selectableFiles.length > 0 && selectableInView === selectableFiles.length;
  const someInViewSelected = selectableInView > 0 && !allInViewSelected;

  const toggleSelectAllInView = () => {
    setSelected(previous => {
      const next = new Map(previous);
      selectableFiles.forEach(file => {
        if (allInViewSelected) next.delete(file.id);
        else next.set(file.id, file);
      });
      return next;
    });
  };

  const pickedCount = [...selected.values()].filter(file => !libraryIds.has(songIdFor(file.id))).length;
  const selectedBytes = [...selected.values()].reduce((total, file) => total + (Number(file.size) || 0), 0);
  const showReconnect = error && RECONNECT_CODES.has(error.code);

  const renderBody = () => {
    if (!configured) {
      return (
        <StatusPanel
          title={`${labels.name} is not configured`}
          message={`Set ${labels.setupVar} in your environment and reload the app. See the README for setup steps.`}
        />
      );
    }

    if (!connected) {
      return (
        <StatusPanel title={`Connect ${labels.name}`} message={labels.consent}>
          <Button loading={connecting} onClick={connect}>
            <Icon size={15} />
            Connect {labels.name}
          </Button>
        </StatusPanel>
      );
    }

    if (showReconnect) {
      return (
        <StatusPanel
          title={error.code === 'denied' ? 'Permission denied' : `${labels.name} needs you to reconnect`}
          message={error.message}
        >
          <div className="flex flex-wrap justify-center gap-2">
            <Button loading={connecting} onClick={reconnect}>Reconnect</Button>
            <Button variant="outline" onClick={() => setError(null)}>Dismiss</Button>
          </div>
        </StatusPanel>
      );
    }

    return (
      <>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {!debouncedQuery && crumbs.length > 1 ? (
            <Button variant="ghost" size="sm" onClick={() => goToCrumb(crumbs.length - 2)} aria-label="Back">
              <FaArrowLeft size={12} />
            </Button>
          ) : null}
          <nav aria-label="Folder path" className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-slate-400">
            {debouncedQuery ? (
              <span className="text-slate-200">Search results for &ldquo;{debouncedQuery}&rdquo;</span>
            ) : crumbs.map((crumb, index) => (
              <span key={`${crumb.id}-${index}`} className="flex items-center gap-1">
                {index > 0 ? <span className="text-slate-600">/</span> : null}
                <button
                  type="button"
                  onClick={() => goToCrumb(index)}
                  className="rounded px-1 py-0.5 transition hover:bg-ink-800 hover:text-white"
                  aria-current={index === crumbs.length - 1 ? 'page' : undefined}
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </nav>
        </div>

        {preview ? (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-950 p-3">
            <p className="min-w-0 flex-1 truncate text-xs text-slate-300">Previewing {preview.name}</p>
            <audio src={preview.url} controls autoPlay className="h-9 w-full sm:w-80" />
            <Button variant="ghost" size="sm" onClick={closePreview}>Close preview</Button>
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-400" role="status">
            <Spinner className="text-xl text-brand-300" />
            Loading from {labels.name}...
          </div>
        ) : error ? (
          <StatusPanel title="Could not load files" message={error.message || 'Something went wrong.'}>
            <Button variant="outline" onClick={() => setReloadKey(key => key + 1)}>Try again</Button>
          </StatusPanel>
        ) : visibleFiles.length ? (
          <>
            {selectableFiles.length ? (
              <label className="mb-2 flex w-fit cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  className="h-4 w-4 cursor-pointer accent-brand-300"
                  checked={allInViewSelected}
                  ref={element => { if (element) element.indeterminate = someInViewSelected; }}
                  onChange={toggleSelectAllInView}
                />
                {allInViewSelected ? 'Deselect all' : 'Select all'}
                <span className="text-slate-500">
                  ({selectableFiles.length} audio file{selectableFiles.length === 1 ? '' : 's'}{debouncedQuery ? ' in results' : ' in this folder'})
                </span>
              </label>
            ) : null}
          <ul className="flex flex-col gap-1" aria-label="Files">
            {visibleFiles.map(file => (
              <FileRow
                key={file.id}
                file={file}
                folder={isFolder(file)}
                inLibrary={libraryIds.has(songIdFor(file.id))}
                selected={selected.has(file.id)}
                previewing={previewingId === file.id}
                previewActive={preview?.id === file.id}
                onOpen={() => openFolder(file)}
                onToggle={() => toggleSelect(file)}
                onPreview={() => togglePreview(file)}
              />
            ))}
          </ul>
          </>
        ) : (
          <StatusPanel
            title={debouncedQuery ? 'No matching audio files' : 'No audio files here'}
            message={debouncedQuery
              ? 'Try a different name. Supported formats: MP3, WAV, FLAC, M4A, AAC and OGG.'
              : 'Open another folder, or search for a song by name.'}
          />
        )}
      </>
    );
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!importing) onClose();
      }}
      title={`Add music from ${labels.name}`}
      size="xl"
      footer={connected && !showReconnect ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400" role="status">
            {importing
              ? `Importing ${importing.done} of ${importing.total}...`
              : `${pickedCount} selected${pickedCount ? ` · ${formatBytes(selectedBytes)}` : ''}. Files stay in ${labels.name}.`}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={Boolean(importing)}>Cancel</Button>
            <Button onClick={importSelected} disabled={!pickedCount || Boolean(importing)} loading={Boolean(importing)}>
              Import selected
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      )}
    >
      <div role="tablist" aria-label="Cloud provider" className="mb-4 flex gap-2">
        {Object.keys(LABELS).map(id => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === providerId}
            disabled={Boolean(importing)}
            onClick={() => onSwitch(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
              id === providerId ? 'bg-ink-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {LABELS[id].name}
          </button>
        ))}
      </div>

      {connected ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={13} />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search audio files by name"
              aria-label="Search audio files by name"
              className="w-full rounded-xl border border-ink-700 bg-ink-950 py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-slate-400"
            />
          </div>
          <ProviderBadge provider={providerId} />
        </div>
      ) : null}

      {renderBody()}
    </Modal>
  );
};

const StatusPanel = ({ title, message, children }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-700 px-6 py-12 text-center">
    <h3 className="text-sm font-semibold text-white">{title}</h3>
    {message ? <p className="mt-2 max-w-md text-sm text-slate-400">{message}</p> : null}
    {children ? <div className="mt-5">{children}</div> : null}
  </div>
);

const FileRow = ({
  file,
  folder,
  inLibrary,
  selected,
  previewing,
  previewActive,
  onOpen,
  onToggle,
  onPreview,
}) => {
  const modified = file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : '';

  if (folder) {
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-ink-800"
        >
          <FaFolder className="shrink-0 text-brand-300" size={16} />
          <span className="min-w-0 flex-1 truncate text-sm text-slate-100">{file.name}</span>
          <span className="text-xs text-slate-500">{modified}</span>
        </button>
      </li>
    );
  }

  return (
    <li className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${selected ? 'bg-ink-800' : 'hover:bg-ink-900'}`}>
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 cursor-pointer accent-brand-300 disabled:cursor-not-allowed"
        checked={selected}
        disabled={inLibrary}
        onChange={onToggle}
        aria-label={`Select ${file.name}`}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-slate-100" title={file.name}>{file.name}</p>
        <p className="truncate text-xs text-slate-500">
          {file.mimeType || 'audio'} · {formatBytes(Number(file.size) || 0)}{modified ? ` · ${modified}` : ''}
        </p>
      </div>
      {inLibrary ? (
        <span className="shrink-0 rounded-full bg-ink-700 px-2 py-0.5 text-[10px] font-medium text-slate-200">In library</span>
      ) : null}
      <button
        type="button"
        onClick={onPreview}
        disabled={previewing}
        aria-label={previewActive ? `Stop preview of ${file.name}` : `Preview ${file.name}`}
        title={previewActive ? 'Stop preview' : 'Preview (downloads the full file)'}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-800 text-slate-200 ring-1 ring-ink-600 transition hover:bg-white hover:text-black disabled:opacity-50"
      >
        {previewing ? <Spinner className="text-sm" /> : previewActive ? <FaStop size={11} /> : <FaPlay size={11} />}
      </button>
    </li>
  );
};

export default CloudBrowser;
