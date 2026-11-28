import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FaTimes } from 'react-icons/fa';
import IconButton from './IconButton';

const Drawer = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div
        className="nt-animate-fade absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="nt-animate-in absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-ink-900 shadow-2xl shadow-black/60"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/5 px-5 py-4">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <IconButton label="Close queue" onClick={onClose}>
            <FaTimes size={18} />
          </IconButton>
        </div>
        <div className="nt-scrollbar flex-1 overflow-y-auto p-5">{children}</div>
      </aside>
    </div>,
    document.body
  );
};

export default Drawer;
