import Card from 'src/components/ui/Card';
import { useLibrary } from 'src/context/library';
import { useCloud } from 'src/context/cloud';

const SHORTCUTS = [
  ['Space', 'Play / pause'],
  ['← / →', 'Seek back / forward 5 seconds'],
  ['↑ / ↓', 'Volume up / down'],
  ['M', 'Mute / unmute'],
  ['N / P', 'Next / previous track'],
  ['S', 'Toggle shuffle'],
  ['R', 'Cycle repeat (off → all → one)'],
];

const Row = ({ label, children }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-800 py-3 last:border-0">
    <span className="text-sm text-slate-200">{label}</span>
    <span className="text-sm text-slate-400">{children}</span>
  </div>
);

function Settings() {
  const { tracks, playlists } = useLibrary();
  const cloud = useCloud();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">Your library lives in this browser. There are no accounts or uploads.</p>
      </div>

      <Card className="p-5">
        <h2 className="mb-2 text-sm font-semibold text-white">Library</h2>
        <Row label="Songs">{tracks.length}</Row>
        <Row label="Playlists">{playlists.length}</Row>
        <Row label="Where your data is stored">This browser only (IndexedDB). Clearing site data removes your library and playlists.</Row>
        <Row label="Google Drive">
          {cloud?.connected
            ? `${cloud.account?.email || cloud.account?.name || 'Connected'}${cloud.sessionActive ? '' : ' (reconnect to play)'}`
            : 'Not connected'}
        </Row>
      </Card>

      <Card className="p-5">
        <h2 className="mb-2 text-sm font-semibold text-white">Keyboard shortcuts</h2>
        <p className="mb-3 text-xs text-slate-500">Shortcuts are ignored while typing in a field.</p>
        {SHORTCUTS.map(([keys, action]) => (
          <Row key={keys} label={action}>
            <kbd className="rounded-md bg-ink-800 px-2 py-1 text-xs text-slate-200 ring-1 ring-ink-600">{keys}</kbd>
          </Row>
        ))}
      </Card>
    </div>
  );
}

export default Settings;
