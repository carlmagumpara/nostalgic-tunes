import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'bootstrap/dist/css/bootstrap.min.css';
import 'src/bootstrap-themes/bootstrap.min (2).css';
import 'src/tailwind.css';
import 'src/index.scss';

import { BrowserRouter } from 'react-router-dom';
import App from 'src/App';
import { LibraryProvider } from 'src/context/library';
import { AntMessageProvider } from 'src/context/ant-message';
import { ConfirmProvider } from 'src/shared/confirm';

const root = createRoot(document.getElementById('root'));

root.render(
  <StrictMode>
    <LibraryProvider>
      <BrowserRouter>
        <ConfirmProvider>
          <AntMessageProvider>
            <App />
          </AntMessageProvider>
        </ConfirmProvider>
      </BrowserRouter>
    </LibraryProvider>
  </StrictMode>
);
