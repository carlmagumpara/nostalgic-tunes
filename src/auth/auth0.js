import { createAuth0Client } from '@auth0/auth0-spa-js';

const domain = import.meta.env.VITE_AUTH0_DOMAIN;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID;
const audience = import.meta.env.VITE_AUTH0_AUDIENCE;

let clientPromise;

export const isAuth0Configured = () => Boolean(domain && clientId && audience);

export const getAuth0Client = () => {
  if (!isAuth0Configured()) {
    throw new Error(
      'Auth0 is not configured. Set VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID and VITE_AUTH0_AUDIENCE.'
    );
  }

  if (!clientPromise) {
    clientPromise = createAuth0Client({
      domain,
      clientId,
      cacheLocation: 'localstorage',
      useRefreshTokens: true,
      useRefreshTokensFallback: true,
      authorizationParams: {
        audience,
        scope: 'openid profile email',
        redirect_uri: window.location.origin,
      },
    });
  }

  return clientPromise;
};

export const getAccessToken = async () => {
  const client = await getAuth0Client();
  return client.getTokenSilently();
};

export const login = async () => {
  const client = await getAuth0Client();
  await client.loginWithRedirect();
};

export const logout = async () => {
  const client = await getAuth0Client();
  // auth0-spa-js v2 reads `returnTo` from `logoutParams`, not top-level.
  await client.logout({ logoutParams: { returnTo: window.location.origin } });
};
