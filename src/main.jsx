import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from 'src/App';
import { CloudProvider } from 'src/context/cloud';
import { LibraryProvider } from 'src/context/library';
import { ToastProvider } from 'src/context/toast';
import { ConfirmProvider } from 'src/shared/confirm';
import 'src/index.css';

const root = createRoot(document.getElementById('root'));

root.render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <ConfirmProvider>
          <CloudProvider>
            <LibraryProvider>
              <App />
            </LibraryProvider>
          </CloudProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
