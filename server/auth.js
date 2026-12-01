import { createHash } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
import { ApiError } from './errors.js';

/**
 * Auth0 is used only to prove who the visitor is. Once verified, the app
 * issues its own short-lived, httpOnly session cookie. The cookie is sent
 * automatically by <audio> elements (which cannot set Authorization headers),
 * so private streams work without putting access tokens in URLs.
 */

const SESSION_COOKIE = 'nt_session';
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

const authDomain = () => process.env.AUTH0_DOMAIN || process.env.VITE_AUTH0_DOMAIN;
const authAudience = () => process.env.AUTH0_AUDIENCE || process.env.VITE_AUTH0_AUDIENCE;
const sessionSecret = () => process.env.SESSION_SECRET || process.env.AUTH0_SECRET;

const requireConfig = () => {
  if (!authDomain() || !authAudience() || !sessionSecret()) {
    throw new ApiError(
      'Auth0 is not configured on the server (set AUTH0_DOMAIN, AUTH0_AUDIENCE and SESSION_SECRET)',
      500
    );
  }
};

let jwks;
const getJwks = () => {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${authDomain()}/.well-known/jwks.json`));
  }
  return jwks;
};

/** Stable, non-reversible identifier used as the owner prefix of blob paths. */
export const ownerKeyFor = sub =>
  createHash('sha256').update(sub).digest('hex').slice(0, 24);

/** Verifies the Auth0 access token returned to the browser after login. */
export const verifyAuth0Token = async token => {
  requireConfig();

  if (typeof token !== 'string' || !token) {
    throw new ApiError('An Auth0 access token is required', 401);
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: `https://${authDomain()}/`,
      audience: authAudience(),
      algorithms: ['RS256'],
    });

    if (!payload.sub) throw new Error('Missing subject');
    return payload;
  } catch {
    throw new ApiError('Invalid or expired Auth0 session', 401);
  }
};

const secretKey = () => new TextEncoder().encode(sessionSecret());

export const createSession = async claims => {
  requireConfig();

  const sub = claims.sub;
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub,
    ownerKey: ownerKeyFor(sub),
    name: claims.name || claims.nickname || '',
    email: claims.email || '',
  };

  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_MAX_AGE)
    .sign(secretKey());

  return { token, payload, maxAge: SESSION_MAX_AGE };
};

export const readSession = async request => {
  requireConfig();

  const cookieHeader = request?.headers?.get?.('cookie') || '';
  const match = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(cookieHeader);

  if (!match) return null;

  let token;
  try {
    token = decodeURIComponent(match[1]);
  } catch {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    if (!payload.sub || !payload.ownerKey) return null;
    return payload;
  } catch {
    return null;
  }
};

export const getSession = async request => {
  const session = await readSession(request);
  if (!session) throw new ApiError('Sign in to continue', 401);
  return session;
};

const isSecureRequest = request => {
  const forwarded = request?.headers?.get?.('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0].trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return true;
  }
};

export const sessionCookie = (token, request, maxAge = SESSION_MAX_AGE) => {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
};

export const clearSessionCookie = request => {
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
};
