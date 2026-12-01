import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearAppSession, ensureSession } from 'src/api/library';
import { getAuth0Client, login, logout as auth0Logout } from 'src/auth/auth0';
import LogoLoader from 'src/shared/logo-loader';
import { clearMediaCache } from 'src/utils/media-cache';
import { AuthErrorMessage, LoginScreen } from 'src/pages/login';

const Context = createContext();
const PREVIOUS_USER_KEY = 'nt-auth-user';

export const AuthProvider = ({ children }) => {
  const [state, setState] = useState({ ready: false, user: null, session: null, error: null });

  useEffect(() => {
    let active = true;

    const start = async () => {
      try {
        const client = await getAuth0Client();

        // Auth0 sends the browser back with ?code=...&state=... (or ?error=...)
        // after login. Consume the callback, then strip those params from the
        // URL so they can't linger or re-trigger on reload.
        const params = new URLSearchParams(window.location.search);
        if ((params.has('code') || params.has('error')) && params.has('state')) {
          try {
            await client.handleRedirectCallback();
          } finally {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }

        const authenticated = await client.isAuthenticated();
        if (!authenticated) {
          if (active) setState({ ready: true, user: null, session: null, error: null });
          return;
        }

        const user = await client.getUser();
        const session = await ensureSession();

        // A different account on the same browser must not inherit cached media.
        try {
          const previous = window.localStorage.getItem(PREVIOUS_USER_KEY);
          if (previous && previous !== session.user.sub) clearMediaCache().catch(() => {});
          window.localStorage.setItem(PREVIOUS_USER_KEY, session.user.sub);
        } catch {
          // Storage can be unavailable (private mode); auth itself still works.
        }

        if (active) setState({ ready: true, user, session, error: null });
      } catch (error) {
        if (active) {
          setState({
            ready: true,
            user: null,
            session: null,
            error: error?.message || 'Unable to complete sign in.',
          });
        }
      }
    };

    start();
    return () => { active = false; };
  }, []);

  const handleLogin = useCallback(() => {
    login().catch(() => {});
  }, []);

  const handleRetry = useCallback(() => {
    setState({ ready: false, user: null, session: null, error: null });
    window.location.reload();
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await clearAppSession();
    } catch {
      // Still sign out of Auth0 even if the session cookie was already gone.
    }

    clearMediaCache().catch(() => {});

    try {
      window.localStorage.removeItem(PREVIOUS_USER_KEY);
    } catch {
      // Ignore storage errors.
    }

    try {
      await auth0Logout();
    } catch {
      window.location.reload();
    }
  }, []);

  const value = {
    ...state,
    login: handleLogin,
    logout: handleLogout,
  };

  return (
    <Context.Provider value={value}>
      {!state.ready ? (
        <div className="flex min-h-screen items-center justify-center bg-ink-950">
          <LogoLoader />
        </div>
      ) : state.error ? (
        <AuthErrorMessage message={state.error} onRetry={handleRetry} />
      ) : !state.user ? (
        <LoginScreen onLogin={handleLogin} />
      ) : (
        children
      )}
    </Context.Provider>
  );
};

export const useAuth = () => useContext(Context) || {};
