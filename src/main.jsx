import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from 'src/App';
import { LibraryProvider } from 'src/context/library';
import { ToastProvider } from 'src/context/toast';
import { ConfirmProvider } from 'src/shared/confirm';
import { AuthProvider } from 'src/context/auth';
import 'src/index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const root = createRoot(document.getElementById('root'));

root.render(
  <StrictMode>
    <AuthProvider>
      <LibraryProvider>
        <BrowserRouter>
          <ToastProvider>
            <ConfirmProvider>
              <App />
            </ConfirmProvider>
          </ToastProvider>
        </BrowserRouter>
      </LibraryProvider>
    </AuthProvider>
  </StrictMode>
);
