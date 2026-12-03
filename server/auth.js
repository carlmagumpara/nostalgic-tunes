import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { ApiError } from './errors.js';

/**
 * App-level session backed by a short-lived, httpOnly cookie.
 *
 * Auth0 proves identity once (see /api/auth-token). We then issue our OWN
 * session so every data route can enforce per-user ownership. The browser
 * cannot read the cookie; same-origin <audio>/<img>/fetch send it. The cookie
 * is re-checked server-side on every protected request — never trust a
 * client-supplied owner/sub.
 */

export const SESSION_COOKIE = 'nt_session';
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

const sessionSecret = () => process.env.SESSION_SECRET || process.env.AUTH0_SECRET;

const requireConfig = () => {
  if (!sessionSecret()) {
    throw new ApiError('Server session is not configured (set SESSION_SECRET or AUTH0_SECRET)', 500);
  }
};

const secretKey = () => new TextEncoder().encode(sessionSecret());

/** Stable, non-reversible identifier used as the per-user blob/manifest key. */
export const ownerKeyFor = sub => createHash('sha256').update(sub).digest('hex').slice(0, 24);

export const sessionUser = session => ({
  sub: session.sub,
  ownerKey: session.ownerKey,
  name: session.name || '',
  email: session.email || '',
});

export const createSession = async user => {
  requireConfig();

  const sub = user?.sub;
  if (!sub) throw new ApiError('Cannot create session without a subject', 401);

  const ownerKey = ownerKeyFor(sub);
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub,
    ownerKey,
    name: user.name || '',
    email: user.email || '',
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

/** Throws 401 when there's no valid session; returns it otherwise. */
export const requireSession = async request => {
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
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
};

export const clearSessionCookie = request => {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
};

/* ------------------------- per-user ownership ------------------------- */

/** Unowned (pre-auth / not-yet-migrated) tracks belong to no one. */
const legacyOwnerSub = () => process.env.LEGACY_OWNER_SUB || '';

export const hasAccessToTrack = (track, session) =>
  Boolean(session) &&
  (track?.owner === session.sub ||
    (!track?.owner && Boolean(legacyOwnerSub()) && legacyOwnerSub() === session.sub));

export const ownedPathsFor = track =>
  [track?.audioPath, track?.picturePath].filter(Boolean);

export const audioPrefixFor = session => `musics/${session.ownerKey}/`;
export const coverPrefixFor = session => `covers/${session.ownerKey}/`;
