import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LibraryProvider } from 'src/context/library';
import LogoLoader from 'src/shared/logo-loader';
import LoginScreen from 'src/pages/login';
import logo from 'src/assets/logo.png';
import Button from 'src/components/ui/Button';

/**
 * App-level authentication backed by Auth0 **Universal Login** with the
 * authorization-code flow + **PKCE**.
 *
 * Unlike `@auth0/auth0-react`, the authorization-code exchange is performed by
 * OUR server (`/api/auth-token`), which adds the `AUTH0_CLIENT_SECRET`
 * server-side. This works regardless of the Auth0 application type and never
 * exposes any secret to the browser. The server verifies the returned
 * `id_token` (signature/issuer/audience) before we trust the user claims.
 *
 * Only non-secret `{ user }` data is kept client-side (sessionStorage).
 */

export const CALLBACK_PATH = '/auth/callback';
const USER_STORAGE_KEY = 'nt_auth_user';

const SCOPE = 'openid profile email';

/* ----------------------------- PKCE helpers ----------------------------- */

const base64url = bytes => {
  let str = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) str += String.fromCharCode(arr[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const randomString = (length = 64) => {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64url(bytes);
};

const sha256Challenge = async verifier => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
};

/* ----------------------------- session store ---------------------------- */

const readStoredUser = () => {
  try {
    const raw = window.sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeStoredUser = user => {
  try {
    if (user) window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else window.sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // sessionStorage unavailable (private mode); in-memory auth still works.
  }
};

/* ------------------------------- context -------------------------------- */

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext) || {};

// Back-compat alias for components written against @auth0/auth0-react's hook.
export const useAuth0 = useAuth;

const CenteredShell = ({ children }) => (
  <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4 text-center">
    <div className="w-full max-w-md rounded-2xl border border-ink-800 bg-ink-900 p-8 shadow-xl">
      {children}
    </div>
  </div>
);

const StatusScreen = ({ title, message, action }) => (
  <CenteredShell>
    <img src={logo} alt="" className="mx-auto mb-4 h-12 w-12 rounded-2xl object-cover ring-1 ring-ink-700" />
    <h1 className="text-base font-semibold text-white">{title}</h1>
    {message ? <p className="mt-2 text-sm text-slate-400">{message}</p> : null}
    {action ? <div className="mt-5">{action}</div> : null}
  </CenteredShell>
);

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();

  // undefined=loading, null=not configured, {domain,clientId}=ok
  const [auth0, setAuth0] = useState(undefined);
  const [configError, setConfigError] = useState(null);
  const [user, setUser] = useState(readStoredUser);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const callbackHandled = useRef(false);

  const redirectUri = `${window.location.origin}${CALLBACK_PATH}`;

  /* 1. Load non-secret Auth0 config from our server. */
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

  /* 2. Begin Universal Login (PKCE). */
  const login = useCallback(
    async returnTo => {
      if (!auth0?.domain || !auth0?.clientId) {
        setError(new Error('Auth0 is not configured.'));
        return;
      }

      const verifier = randomString();
      const state = randomString(32);
      const target = typeof returnTo === 'string' && returnTo ? returnTo : '/';

      try {
        window.sessionStorage.setItem('nt_pkce_verifier', verifier);
        window.sessionStorage.setItem('nt_oauth_state', state);
        window.sessionStorage.setItem('nt_oauth_return_to', target);
      } catch {
        // Without sessionStorage the callback can't verify `state`; fail safe.
        setError(new Error('Unable to start sign in (storage unavailable).'));
        setIsLoading(false);
        return;
      }

      const params = new URLSearchParams({
        response_type: 'code',
        client_id: auth0.clientId,
        redirect_uri: redirectUri,
        scope: SCOPE,
        state,
        code_challenge: await sha256Challenge(verifier),
        code_challenge_method: 'S256',
      });

      window.location.assign(`https://${auth0.domain}/authorize?${params.toString()}`);
    },
    [auth0, redirectUri]
  );

  /* 3. On return from Auth0, exchange `code` on the server. */
  useEffect(() => {
    if (auth0 === undefined) return; // still loading config
    if (callbackHandled.current) return;
    callbackHandled.current = true;

    const run = async () => {
      if (!auth0) {
        setIsLoading(false);
        return;
      }

      if (window.location.pathname !== CALLBACK_PATH) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get('error');
        if (oauthError) {
          throw new Error(params.get('error_description') || oauthError);
        }

        const code = params.get('code');
        const returnedState = params.get('state');

        let expectedState = null;
        let verifier = null;
        let returnTo = '/';
        try {
          expectedState = window.sessionStorage.getItem('nt_oauth_state');
          verifier = window.sessionStorage.getItem('nt_pkce_verifier');
          returnTo = window.sessionStorage.getItem('nt_oauth_return_to') || '/';
        } catch {
          // handled below
        }

        if (!code) throw new Error('Missing authorization code.');
        if (!verifier) throw new Error('Missing PKCE verifier.');
        if (!expectedState || returnedState !== expectedState) throw new Error('Invalid state.');

        const response = await fetch('/api/auth-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ code, codeVerifier: verifier, redirectUri }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error || `Sign in failed (${response.status})`);

        const nextUser = data?.user || null;
        setUser(nextUser);
        writeStoredUser(nextUser);

        // New account on this browser must not inherit cached media.
        try {
          const { clearMediaCache } = await import('src/utils/media-cache');
          await clearMediaCache().catch(() => {});
        } catch {
          // ignore
        }

        try {
          window.sessionStorage.removeItem('nt_oauth_state');
          window.sessionStorage.removeItem('nt_pkce_verifier');
          window.sessionStorage.removeItem('nt_oauth_return_to');
        } catch {
          // ignore
        }

        navigate(returnTo, { replace: true });
      } catch (err) {
        setUser(null);
        writeStoredUser(null);
        setError(err instanceof Error ? err : new Error('Sign in failed'));
        // Strip `code`/`state` so a retry starts clean.
        window.history.replaceState({}, document.title, CALLBACK_PATH);
      } finally {
        setIsLoading(false);
      }
    };

    run();
  }, [auth0, navigate, redirectUri]);

  /* 4. Logout: clear local + server session + cached media, then Auth0. */
  const logout = useCallback(async () => {
    setUser(null);
    writeStoredUser(null);
    setError(null);

    // Clear our app session cookie.
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // ignore; still log out of Auth0
    }

    // Don't let cached audio/art from this account leak to the next one.
    try {
      const { clearMediaCache } = await import('src/utils/media-cache');
      await clearMediaCache().catch(() => {});
    } catch {
      // ignore
    }

    if (!auth0?.domain) {
      window.location.reload();
      return;
    }

    const params = new URLSearchParams({
      client_id: auth0.clientId || '',
      post_logout_redirect_uri: window.location.origin,
    });
    window.location.assign(`https://${auth0.domain}/oidc/logout?${params.toString()}`);
  }, [auth0]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      error,
      loginWithRedirect: ({ appState } = {}) => login(appState?.returnTo),
      logout,
      getAccessTokenSilently: async () => {
        throw new Error('No access token is exposed to the browser in this app.');
      },
    }),
    [user, isLoading, error, login, logout]
  );

  /* ------------------------------ rendering ----------------------------- */

  if (auth0 === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <LogoLoader />
      </div>
    );
  }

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

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <LogoLoader />
      </div>
    );
  }

  if (error) {
    return (
      <StatusScreen
        title="Sign in failed"
        message={error.message || 'Auth0 could not complete sign in.'}
        action={
          <Button variant="outline" onClick={() => window.location.assign(window.location.origin + '/')}>
            Try again
          </Button>
        }
      />
    );
  }

  if (!user) {
    return (
      <AuthContext.Provider value={value}>
        <LoginScreen
          onLogin={() =>
            login(
              window.location.pathname === CALLBACK_PATH
                ? '/'
                : window.location.pathname + window.location.search + window.location.hash
            )
          }
        />
      </AuthContext.Provider>
    );
  }

  return (
    <AuthContext.Provider value={value}>
      <LibraryProvider>{children}</LibraryProvider>
    </AuthContext.Provider>
  );
};
