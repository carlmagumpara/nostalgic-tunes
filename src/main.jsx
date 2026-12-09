import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from 'src/App';
import ExternalMiniPlayer from 'src/components/player/mini-player';
import { AuthProvider } from 'src/context/auth';
import { ToastProvider } from 'src/context/toast';
import { ConfirmProvider } from 'src/shared/confirm';
import 'src/index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const root = createRoot(document.getElementById('root'));
const isExternalMiniPlayerTab = window.location.pathname === '/mini-player';

root.render(
  <StrictMode>
    <BrowserRouter>
      {isExternalMiniPlayerTab ? (
        <ExternalMiniPlayer />
      ) : (
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <App />
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      )}
    </BrowserRouter>
  </StrictMode>
);
