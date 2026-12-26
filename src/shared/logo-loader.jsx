import { FaSpinner } from 'react-icons/fa';
import logo from 'src/assets/logo.png';

function LogoLoader() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="relative mb-5">
        <img src={logo} alt="" className="h-20 w-20 rounded-2xl object-cover ring-1 ring-ink-700" />
        <FaSpinner className="absolute -bottom-2 -right-2 animate-spin text-2xl text-brand-red" />
      </div>
      <p className="text-sm font-medium text-slate-300">Opening your library...</p>
      <p className="mt-1 text-xs text-slate-500">Reading your library from this browser</p>
    </div>
  );
}

export default LogoLoader;
