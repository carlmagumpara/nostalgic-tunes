import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FaCheckCircle, FaExclamationCircle, FaInfoCircle, FaTimes } from 'react-icons/fa';

const Context = createContext();

const TONES = {
  success: {
    icon: FaCheckCircle,
    className: 'border-ink-700 bg-ink-900 text-slate-100',
    iconClassName: 'text-slate-300',
  },
  error: {
    icon: FaExclamationCircle,
    className: 'border-ink-700 bg-ink-900 text-slate-100',
    iconClassName: 'text-slate-300',
  },
  info: {
    icon: FaInfoCircle,
    className: 'border-ink-700 bg-ink-900 text-slate-100',
    iconClassName: 'text-slate-300',
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback(id => {
    setToasts(previous => previous.filter(toast => toast.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const push = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts(previous => [...previous, { id, type, message }]);
    timers.current.set(id, setTimeout(() => dismiss(id), 4500));
  }, [dismiss]);

  useEffect(() => () => {
    timers.current.forEach(timer => clearTimeout(timer));
    timers.current.clear();
  }, []);

  const api = useMemo(() => ({
    success: message => push('success', message),
    error: message => push('error', message),
    info: message => push('info', message),
  }), [push]);

  return (
    <Context.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map(toast => {
          const tone = TONES[toast.type] || TONES.info;
          const Icon = tone.icon;

          return (
            <div
              key={toast.id}
              role="status"
              className={`nt-animate-up pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${tone.className}`}
            >
              <Icon className={`mt-0.5 shrink-0 ${tone.iconClassName}`} size={17} />
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="shrink-0 opacity-60 transition hover:opacity-100"
                onClick={() => dismiss(toast.id)}
              >
                <FaTimes size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </Context.Provider>
  );
};

export const useToast = () => useContext(Context) || {};
