import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LibraryProvider } from 'src/context/library';
import LogoLoader from 'src/shared/logo-loader';
import LoginScreen from 'src/pages/login';
import logo from 'src/assets/logo.png';
import Button from 'src/components/ui/Button';

/** Auth0 sends users back here after Universal Login; no secrets in the URL. */
export const CALLBACK_PATH = '/auth/callback';

const CenteredShell = ({ children }) => (
  <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4 text-center">
    <div className="w-full max-w-md rounded-2xl border border-ink-800 bg-ink-900 p-8 shadow-xl">
      {children}
    </div>
  </div>
);

const LoadingScreen = () => <LogoLoader />;

const StatusScreen = ({ title, message, action }) => (
  <CenteredShell>
    <img src={logo} alt="" className="mx-auto mb-4 h-12 w-12 rounded-2xl object-cover ring-1 ring-ink-700" />
    <h1 className="text-base font-semibold text-white">{title}</h1>
    {message ? <p className="mt-2 text-sm text-slate-400">{message}</p> : null}
    {action ? <div className="mt-5">{action}</div> : null}
  </CenteredShell>
);

/**
 * Gate: only render the app once Auth0 reports an authenticated session.
 * `isLoading` covers the redirect-callback round trip after Universal Login.
 */
const RequireAuth = ({ children }) => {
  const { isLoading, isAuthenticated, error, loginWithRedirect } = useAuth0();
  const location = useLocation();

  if (isLoading) return <LoadingScreen />;

  if (error) {
    return (
      <StatusScreen
        title="Sign in failed"
        message={error.message || 'Auth0 could not complete sign in.'}
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLogin={() =>
          loginWithRedirect({
            appState: { returnTo: location.pathname + location.search + location.hash },
          })
        }
      />
    );
  }

  return <LibraryProvider>{children}</LibraryProvider>;
};

/**
 * Reads non-secret Auth0 config (domain + client ID) from the server's
 * `/api/config`. These values are safe to expose; secrets stay server-side.
 */
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [auth0, setAuth0] = useState(undefined); // undefined=loading, null=not configured
  const [configError, setConfigError] = useState(null);

  useEffect(() => {
    let active = true;

    fetch('/api/config', { headers: { Accept: 'application/json' } })
      .then(response => {
        if (!response.ok) throw new Error(`Unable to load auth config (${response.status})`);
        return response.json();
      })
      .then(data => {
        if (!active) return;
        setAuth0(data?.auth0 || null);
      })
      .catch(err => {
        if (!active) return;
        setConfigError(err?.message || 'Unable to load auth config.');
        setAuth0(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const onRedirectCallback = useCallback(
    appState => {
      navigate(appState?.returnTo || '/', { replace: true });
    },
    [navigate]
  );

  if (auth0 === undefined) return <LoadingScreen />;

  if (!auth0) {
    return (
      <StatusScreen
        title="Authentication isn't configured"
        message={
          configError ||
          'Auth0 needs to be configured. Set AUTH0_DOMAIN and AUTH0_CLIENT_ID on the server (see README).'
        }
      />
    );
  }

  return (
    <Auth0Provider
      domain={auth0.domain}
      clientId={auth0.clientId}
      authorizationParams={{ redirect_uri: window.location.origin + CALLBACK_PATH }}
      onRedirectCallback={onRedirectCallback}
    >
      <RequireAuth>{children}</RequireAuth>
    </Auth0Provider>
  );
};

export const useAuth = () => useAuth0();
