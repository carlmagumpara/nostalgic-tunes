import { Link } from 'react-router-dom';
import { FaMusic } from 'react-icons/fa';
import Button from 'src/components/ui/Button';

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink-950 px-6 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/20">
        <FaMusic size={28} />
      </div>
      <p className="text-5xl font-bold tracking-tight text-white">404</p>
      <h1 className="mt-2 text-lg font-semibold text-slate-200">This page went off-key</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you are looking for does not exist. Head back to your library.
      </p>
      <Link to="/" className="mt-6">
        <Button>Back to library</Button>
      </Link>
    </div>
  );
}

export default NotFound;
