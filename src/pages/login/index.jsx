import { FaExclamationTriangle, FaSignInAlt } from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import Button from 'src/components/ui/Button';
import Card from 'src/components/ui/Card';

export const LoginScreen = ({ onLogin }) => (
  <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
    <Card className="w-full max-w-md rounded-2xl p-8 text-center">
      <img src={logo} alt="" className="mx-auto mb-5 h-16 w-16 rounded-2xl object-cover ring-1 ring-ink-700" />
      <h1 className="text-xl font-semibold text-white">Nostalgic Tunes</h1>
      <p className="mt-2 text-sm text-slate-400">
        Your music library is private. Sign in with Auth0 to see the files you uploaded.
      </p>
      <Button className="mt-6 w-full" onClick={onLogin}>
        <FaSignInAlt size={15} />
        Sign in with Auth0
      </Button>
      <p className="mt-4 text-xs text-slate-500">
        Each uploader has their own library. Files are only visible to the account that uploaded them.
      </p>
    </Card>
  </div>
);

export const AuthErrorMessage = ({ message, onRetry }) => (
  <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
    <Card className="w-full max-w-md rounded-2xl p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-800 text-brand-300">
        <FaExclamationTriangle size={22} />
      </div>
      <h1 className="text-base font-semibold text-white">Could not sign you in</h1>
      <p className="mt-2 break-words text-sm text-slate-400">{message}</p>
      <Button className="mt-6" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </Card>
  </div>
);
