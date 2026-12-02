import { FaLock, FaMusic } from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import Button from 'src/components/ui/Button';

/**
 * Shown when a visitor isn't authenticated. Sign-in is handled by Auth0
 * Universal Login (redirect-based); we never see credentials.
 */
function LoginScreen({ onLogin, busy = false }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-ink-800 bg-ink-900 p-8 text-center shadow-xl">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-ink-800 ring-1 ring-ink-700">
          <img src={logo} alt="" className="h-10 w-10 rounded-xl object-cover" />
        </div>
        <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-ink-800 text-brand-300">
          <FaLock size={16} />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Nostalgic <span className="text-brand-300">Tunes</span>
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in to access your music library. Authentication is provided by Auth0.
        </p>
        <Button className="mt-6 w-full" size="lg" loading={busy} onClick={onLogin}>
          <FaMusic size={14} />
          Sign in
        </Button>
      </div>
    </div>
  );
}

export default LoginScreen;
