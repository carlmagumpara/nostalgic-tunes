import { createContext, useCallback, useContext, useState } from 'react';
import Button from 'src/components/ui/Button';
import Modal from 'src/components/ui/Modal';

const Context = createContext();

export const ConfirmProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);

  const confirm = useCallback(options => new Promise(resolve => {
    setDialog({ ...options, resolve });
  }), []);

  const close = result => {
    dialog?.resolve(result);
    setDialog(null);
  };

  return (
    <Context.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(dialog)}
        onClose={() => close(false)}
        title={dialog?.title || 'Are you sure?'}
        size="sm"
        footer={(
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => close(true)}>
              {dialog?.confirmButtonText || 'Confirm'}
            </Button>
          </div>
        )}
      >
        <p className="text-sm leading-relaxed text-slate-300">{dialog?.confirmation}</p>
      </Modal>
    </Context.Provider>
  );
};

export const useConfirm = () => useContext(Context);
