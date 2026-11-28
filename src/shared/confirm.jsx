import { createContext, useCallback, useContext, useState } from 'react';
import { Button, Modal } from 'react-bootstrap';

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
      <Modal show={Boolean(dialog)} onHide={() => close(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{dialog?.title || 'Are you sure?'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{dialog?.confirmation}</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => close(true)}>
            {dialog?.confirmButtonText || 'Confirm'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Context.Provider>
  );
};

export const useConfirm = () => useContext(Context);
