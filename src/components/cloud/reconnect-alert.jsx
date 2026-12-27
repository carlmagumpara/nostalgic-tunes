import { useState } from 'react';
import { FaGoogleDrive, FaTimes } from 'react-icons/fa';
import Button from 'src/components/ui/Button';
import { useToast } from 'src/context/toast';

/** Floating alert shown when a previously connected Google Drive session expires. */
const ReconnectAlert = ({ onReconnect, onDismiss }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const reconnect = async () => {
    setBusy(true);
    try {
      await onReconnect();
    } catch (err) {
      toast?.error(err.message || 'Could not reconnect Google Drive.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="nt-animate-up fixed right-4 top-20 z-[90] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 rounded-xl border border-ink-600 bg-ink-900 p-4 text-sm text-slate-100 shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <FaGoogleDrive className="mt-0.5 shrink-0 text-brand-300" size={18} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">Google Drive session expired</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Reconnect to keep playing your songs from Google Drive.
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          disabled={busy}
          className="shrink-0 opacity-60 transition hover:opacity-100 disabled:opacity-30"
        >
          <FaTimes size={14} />
        </button>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDismiss} disabled={busy}>Not now</Button>
        <Button size="sm" loading={busy} onClick={reconnect}>Reconnect</Button>
      </div>
    </div>
  );
};

export default ReconnectAlert;
