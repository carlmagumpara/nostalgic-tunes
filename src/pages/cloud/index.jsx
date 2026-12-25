import { useState } from 'react';
import { FaCloud, FaDropbox, FaGoogleDrive, FaMicrosoft } from 'react-icons/fa';
import { useOutletContext } from 'react-router-dom';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';
import { useCloud } from 'src/context/cloud';
import { useLibrary } from 'src/context/library';
import { useToast } from 'src/context/toast';
import { useConfirm } from 'src/shared/confirm';
import { PROVIDERS } from 'src/providers/registry';

const ICONS = { 'google-drive': FaGoogleDrive, dropbox: FaDropbox, onedrive: FaMicrosoft };

const StatusPill = ({ tone, children }) => (
  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
    tone === 'good' ? 'bg-ink-700 text-white ring-ink-500' : 'bg-ink-800 text-slate-400 ring-ink-700'
  }`}
  >
    {children}
  </span>
);

function CloudStorage() {
  const { openImport } = useOutletContext() || {};
  const cloud = useCloud();
  const { tracks, removeTracks } = useLibrary();
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const providerIds = PROVIDERS.filter(provider => provider.status === 'available').map(provider => provider.id);
  const cloudSongs = tracks.filter(track => providerIds.includes(track.provider));

  const run = async (action, success) => {
    setBusy(true);
    try {
      await action();
      if (success) toast?.success(success);
    } catch (error) {
      toast?.error(error.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (provider, connection) => {
    const confirmed = await confirm({
      title: `Disconnect ${provider.name}`,
      confirmation: `Sign out of ${provider.name} and remove the saved connection from this browser. Songs already in your library stay, but you will need to reconnect to play them.`,
      confirmButtonText: 'Disconnect',
    });
    if (!confirmed) return;
    run(() => connection.disconnect(), `${provider.name} disconnected`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-white">Cloud storage</h1>
        <p className="mt-1 text-sm text-slate-400">
          Connect the services where your music lives. The app reads files directly from them and never uploads or copies the audio.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {PROVIDERS.map(provider => {
          const Icon = ICONS[provider.id] || FaCloud;
          const connection = cloud.providers[provider.id];
          const available = provider.status === 'available' && connection;

          return (
            <Card key={provider.id} className="flex flex-col gap-4 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-800 text-brand-300 ring-1 ring-ink-700">
                  <Icon size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{provider.name}</h2>
                    {available ? (
                      connection.connected
                        ? <StatusPill tone="good">{connection.sessionActive ? 'Connected' : 'Reconnect to play'}</StatusPill>
                        : <StatusPill>Not connected</StatusPill>
                    ) : (
                      <StatusPill>Coming soon</StatusPill>
                    )}
                  </div>
                  {available ? (
                    <p className="mt-1 text-xs text-slate-400">
                      {connection.connected
                        ? `Signed in as ${connection.account?.email || connection.account?.name || `a ${provider.name} account`}. Read-only access to audio files.`
                        : 'Read-only access to the audio files you choose. Nothing is uploaded.'}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">This provider is planned and not available yet.</p>
                  )}
                </div>
              </div>

              {available ? (
                <>
                  {!connection.configured ? (
                    <p className="rounded-xl border border-ink-700 bg-ink-950 p-3 text-xs text-slate-300">
                      {provider.name} is not configured. Set <code className="text-white">{provider.setupVar}</code> and reload. See the README for setup.
                    </p>
                  ) : null}

                  <div className="mt-auto flex flex-wrap gap-2">
                    {!connection.connected ? (
                      <Button
                        loading={busy}
                        disabled={!connection.configured || !cloud.ready}
                        onClick={() => run(() => connection.connect(), `${provider.name} connected`)}
                      >
                        <Icon size={14} />
                        Connect {provider.name}
                      </Button>
                    ) : (
                      <>
                        <Button onClick={openImport} disabled={!openImport}>Browse and add music</Button>
                        {!connection.sessionActive ? (
                          <Button
                            variant="outline"
                            loading={busy}
                            onClick={() => run(() => connection.reconnect(), `${provider.name} reconnected`)}
                          >
                            Reconnect
                          </Button>
                        ) : null}
                        <Button variant="ghost" onClick={() => disconnect(provider, connection)} disabled={busy}>Disconnect</Button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="mt-auto">
                  <Button variant="outline" disabled>Coming soon</Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-white">Songs from cloud storage</h2>
        <p className="mt-1 text-xs text-slate-400">
          {cloudSongs.length} cloud song{cloudSongs.length === 1 ? '' : 's'} in your library.
          Removing songs here only removes them from this app.
        </p>
        {cloudSongs.length ? (
          <Button
            className="mt-4"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              const confirmed = await confirm({
                title: 'Remove cloud songs',
                confirmation: `Remove ${cloudSongs.length} song${cloudSongs.length === 1 ? '' : 's'} from your library? The files in cloud storage are not deleted.`,
                confirmButtonText: 'Remove',
              });
              if (!confirmed) return;
              run(() => removeTracks(cloudSongs.map(track => track.id)), 'Cloud songs removed from library');
            }}
          >
            Remove all cloud songs
          </Button>
        ) : null}
      </Card>
    </div>
  );
}

export default CloudStorage;
