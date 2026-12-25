import { useEffect, useState } from 'react';
import Button from 'src/components/ui/Button';
import Modal from 'src/components/ui/Modal';

const NameDialog = ({ open, title, initialName = '', confirmLabel, onSubmit, onClose }) => {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  const trimmed = name.trim();

  const submit = event => {
    event.preventDefault();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={(
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="playlist-name-form" disabled={!trimmed}>{confirmLabel}</Button>
        </div>
      )}
    >
      <form id="playlist-name-form" onSubmit={submit}>
        <label className="block text-xs font-medium text-slate-400" htmlFor="playlist-name">
          Playlist name
        </label>
        <input
          id="playlist-name"
          autoFocus
          maxLength={80}
          value={name}
          onChange={event => setName(event.target.value)}
          className="mt-2 w-full rounded-xl border border-ink-700 bg-ink-950 px-3 py-2.5 text-sm text-white outline-none focus:border-slate-400"
          placeholder="Road trip mix"
        />
      </form>
    </Modal>
  );
};

export default NameDialog;
