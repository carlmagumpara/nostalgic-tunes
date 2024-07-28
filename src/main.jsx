import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import 'bootstrap/dist/css/bootstrap.min.css';
import 'react-datetime/css/react-datetime.css';

import 'src/bootstrap-themes/bootstrap.min (2).css';
// import 'src/bootstrap-themes/bootstrap.min (18).css';
import 'src/index.scss';

import App from "src/App";

import { ReactReduxFirebaseProvider } from 'react-redux-firebase';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { BrowserRouter } from 'react-router-dom';

import { store, persistor } from 'src/store';

import AuthIsLoaded from 'src/pages/components/AuthIsLoaded';

import firebase from 'firebase/compat/app';

import { AntMessageProvider } from 'src/context/ant-message';

import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/storage';
import 'firebase/compat/database';

import { createFirestoreInstance } from 'redux-firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAIdoCQ0utnpK1fWxcTscXdRpjPueYqVLw",
  authDomain: "nostalgictunes-ba43e.firebaseapp.com",
  projectId: "nostalgictunes-ba43e",
  storageBucket: "nostalgictunes-ba43e.appspot.com",
  messagingSenderId: "1098443908571",
  appId: "1:1098443908571:web:4027af8db71ec09efa73fe",
  databaseURL: "https://nostalgictunes-ba43e-default-rtdb.asia-southeast1.firebasedatabase.app",
};

firebase.initializeApp(firebaseConfig);

const rrfConfig = {
  userProfile: 'profiles',
  presence: 'presence',
  sessions: 'sessions',
  useFirestoreForProfile: true,
};

const rrfProps = {
  firebase,
  config: rrfConfig,
  dispatch: store.dispatch,
  createFirestoreInstance,
};

const root = createRoot(document.getElementById("root"));

const error = console.error;

console.error = (...args) => {
  if (/defaultProps/.test(args[0])) return;
  error(...args);
};

root.render(
  // <StrictMode>
    <Provider store={store}>
      <ReactReduxFirebaseProvider {...rrfProps}>
        <PersistGate loading={null} persistor={persistor}>
          <BrowserRouter>
            <AuthIsLoaded>
              <AntMessageProvider>
                <App />
              </AntMessageProvider>
            </AuthIsLoaded>
          </BrowserRouter>
        </PersistGate>
      </ReactReduxFirebaseProvider>
    </Provider>  
  // </StrictMode>
);