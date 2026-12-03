# Nostalgic Tunes

A responsive music library and MP3 player built with **React, Vite, Tailwind CSS and JavaScript (JSX)**. The interface uses a dark, glassy Tailwind design system with reusable UI components. Audio files and artwork are stored in **Vercel Blob** through server-side API routes — there is no Firebase dependency.

## Features

- Upload MP3, M4A, MP4, WAV, AAC or OGG files with drag & drop, ID3 metadata extraction, artwork detection and per-file upload progress
- Store tracks in Vercel Blob; track metadata (title, artist, album, genre, filename, URL, size, MIME type, upload date) lives in a JSON manifest in the same store
- Browse the library and filter by artist, album or genre
- Custom player with play/pause, previous/next, seek, volume/mute, playback speed, shuffle, three repeat modes, queue reordering, media-session controls and keyboard shortcuts
- Playback state (queue, track, volume, speed, shuffle and repeat) is persisted locally and restored on reload; a playing track always starts from the beginning
- Graceful empty, buffering and error states

## Requirements

- Node.js 20.19+ (Node 22/24 recommended — required by Vite 8)
- npm 10+
- A Vercel Blob store (public access)

## Installation

```bash
git clone <your-repository-url>
cd nostalgic-tunes
npm install
cp .env.example .env.local
```

## Vercel Blob setup

1. In the [Vercel dashboard](https://vercel.com/dashboard), open your project (or create one from this repository).
2. Go to **Storage → Create Database → Blob**, create a Blob store and connect it to the project. **Private access is the default and is supported**; public stores work too.
3. Vercel adds `BLOB_READ_WRITE_TOKEN` to the project's environment variables automatically.
4. For local development, copy that value into `.env.local`:

   ```env
   BLOB_READ_WRITE_TOKEN=vercel_blob_rw_...
   # Only needed if your store is public:
   # BLOB_ACCESS=public
   ```

   You can also run `npx vercel env pull .env.local` while the project is linked.

The app reads `/api/config` on startup to learn the store's access mode (`private` by default). Private uploads are streamed back through `/api/stream` with HTTP Range support so seeking works; public stores redirect to the Blob CDN.

> If you see a CORS error mentioning `vercel.com/api/blob`, the store's access mode does not match the configured mode. Set `BLOB_ACCESS` accordingly and redeploy. Private is the default; set `BLOB_ACCESS=public` only for a public store.

The token is only read by server code (`server/vercel-adapter.js` and `server/vite-plugin.js`). Never prefix it with `VITE_` and never commit `.env.local`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server **plus** the Blob API on `http://localhost:5173` |
| `npm run build` | Production static build into `dist/` |
| `npm run preview` | Preview the static build (API routes require a deployed environment) |
| `npm run lint` | ESLint check for JS/JSX |

## API routes

The same handlers power local development and production:

| Route | Purpose |
| --- | --- |
| `GET /api/config` | Returns store access mode + non-secret Auth0 `{domain, clientId}` (public) |
| `POST /api/auth-token` | OAuth code+PKCE exchange; verifies `id_token`; sets `nt_session` (public) |
| `POST /api/logout` | Clears `nt_session` |
| `GET /api/me` | Returns current session user (or 401) |
| `POST /api/upload` | Issues short-lived client upload tokens via `handleUpload`; validates **per-user namespaced** path, MIME type and size; requires session |
| `GET /api/stream?path=…` | Streams audio/artwork with Range; **requires session + caller's own namespaced path + owned track**; redirects for public stores (after checks) |
| `GET /api/tracks` | Reads the track manifest from Blob, **filtered to the caller's own tracks** |
| `POST /api/tracks` | Appends uploaded track metadata to the manifest (stamps `owner`/`ownerKey`; caller's owned blobs only; rejects cross-user ids) |
| `DELETE /api/tracks?id=<id>` | Deletes audio + cover blobs and removes metadata **only for the caller's own track** |

Uploads go directly from the browser to Vercel Blob using a client token, so large MP3s are not limited by Function request body size, and progress can be reported accurately. Blob assigns a unique suffix to every upload, so retries never collide; saving metadata upserts by track id and removes superseded blobs.

Application sign-in is handled by **Auth0** (see **Authentication (Auth0)** below). Vercel **Deployment Protection** can be added as a separate layer.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Seek back / forward 5 seconds |
| `↑` / `↓` | Decrease / increase volume |
| `M` | Mute / unmute |
| `N` / `P` | Next / previous track |
| `S` | Toggle shuffle |
| `R` | Cycle repeat (off → all → one) |

Shortcuts are ignored while typing in form fields.


## Authentication (Auth0)

Sign-in is required to use the app. Authentication uses **Auth0** with **Universal Login** (redirect-based, authorization-code flow with **PKCE**; no passwords touch this app). The React app reads only the non-secret `AUTH0_DOMAIN` + `AUTH0_CLIENT_ID` from the server's `/api/config`; secrets stay server-side. After sign-in Auth0 returns to `/auth/callback`, where the app exchanges `code` + PKCE `code_verifier` for tokens via our own **`POST /api/auth-token`** Vercel Function — which attaches `AUTH0_CLIENT_SECRET` **server-side** (works regardless of Auth0 application type; no secret reaches the browser) and **verifies the `id_token`** (signature via JWKS, issuer, audience, `RS256`) before trusting it. Only non-secret `{ user }` is kept client-side. Sign-out clears the local session and calls Auth0 `/oidc/logout` returning to the app origin. `state` + PKCE `S256` are validated.

**Provisioned via Vercel Marketplace.** `vercel integration add auth0/client` (or **Integrations -> Auth0** in the dashboard) creates a new Auth0 tenant + application, connects this project, and injects `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET` (+ management keys) into the project environment. No code changes are needed to consume them. Removing the integration removes the connected Auth0 account; review the billing plan in the integration settings. `.env.local` is untracked and git-ignored; secrets are not committed.

**Auth0 dashboard checks** (the native integration syncs Vercel deployment domains, but verify for local + canonical origins):

- **Allowed Callback URLs** must include `http://localhost:5173/auth/callback`, `https://<your-production-domain>/auth/callback`.
- **Allowed Logout URLs** must include `http://localhost:5173`, `https://<your-production-domain>`.
- **Allowed Web Origins** / **CORS** must include your origins.

**Local development.** The Vercel native integration stores the Auth0 variables as *Secret*, which can't be pulled to disk. Copy the two **non-secret** values (`AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`) from your Auth0 dashboard into `.env.local`:

```env
AUTH0_DOMAIN=your-tenant.auth0.com
AUTH0_CLIENT_ID=your-spa-client-id
```

then `npm run dev`. (`AUTH0_CLIENT_SECRET` is used **server-side** by `/api/auth-token`; no client secret is sent to the browser.) Production on Vercel needs no extra steps -- the integration injects the variables server-side.

Set **`SESSION_SECRET`** (a long random string; falls back to `AUTH0_SECRET`) so the server can sign its own `httpOnly` `nt_session` cookie. This cookie backs **per-user authorization**, not just sign-in.

> Vercel **Deployment Protection** / **Vercel Authentication** is a separate, additional layer; it doesn't replace app-level Auth0 sign-in.

**Custom metrics.** `server/api.js` emits `api.request` and `api.duration_ms` via `metric()` from `@vercel/functions` (no-op locally); query with `vercel metrics`.


## Per-user library isolation

**A user can only see (and play/edit/delete) tracks they uploaded.** Requires **application-level sign-in** (Auth0) **and** server-side authorization; the client is never trusted.

- **Identity** comes from the server-verified Auth0 `id_token`, turned into a short-lived `httpOnly`, `SameSite=Lax`, `Secure` **`nt_session`** cookie (`server/auth.js`, `HS256`, `SESSION_SECRET`/`AUTH0_SECRET`). `sub` is taken from the verified token, never from request bodies. `GET /api/config`, `POST /api/auth-token`, `POST /api/logout` are public; **all data routes require `nt_session` (401)**.
- **Ownership**: every track records `owner` (Auth0 `sub`) + `ownerKey = sha256(sub).slice(0,24)`. `GET /api/tracks` returns only `hasAccessToTrack`. `POST /api/tracks` stamps `owner`, rejects a track id that belongs to another user, and requires referenced blobs to be in the caller's namespace. `DELETE` re-checks ownership.
- **Blob namespacing**: uploads are stored under `musics/<ownerKey>/…` and `covers/<ownerKey>/…`. `POST /api/upload` `handleUpload` `validateUpload` requires the pathname to start with `musics/<ownerKey>/` or `covers/<ownerKey>/` for the session. `GET /api/stream` requires session, rejects `..`/`\0`, requires `musics/<ownerKey>/`|`covers/<ownerKey>/`, and requires the path to belong to a track in the caller's owned library. `addRandomSuffix` prevents collisions.
- **Vercel Blob's `blob.upload-completed` webhook** is signed by Vercel Blob (not a user) and is exempt from session, but still prefix-checked; `GET /api/stream` and `POST /api/tracks` re-verify ownership before serving/storing.
- **Cached media**: client media cache + service-worker `nt-media-v1` are **cleared on logout and on account switch** (`clearMediaCache`); per-user paths + server re-checks + `403` prevent cross-account reads. The service worker caches `/api/stream` per full URL; a cached response is only ever the current user's own namespaced file, and caches are cleared on logout. (Offline cached content remains readable to the current user; the server still enforces ownership on network.)
- **Existing data**: tracks with **no `owner` are not visible to anyone** under strict isolation. **Do not silently migrate.** To adopt pre-existing tracks, either assign them to a chosen `owner`/`ownerKey` in a **reviewed, reversible migration**, or set **`LEGACY_OWNER_SUB`** to expose *unowned* tracks to exactly one account. No automatic migration is run; nothing is deleted. Separately, existing blobs are not namespaced; with strict `/api/stream` checks those legacy tracks won't stream unless migrated/re-uploaded.
- No admin/role concept; **no Organizations** unless you add them. `AUTH0_SECRET`/`AUTH0_CLIENT_SECRET`/`SESSION_SECRET`/`AUTH0_MANAGEMENT_API_*` are never sent to the browser; `AUTH0_DOMAIN`/`AUTH0_CLIENT_ID` (non-secret) are exposed via `/api/config`. `AUTH0_CLIENT_SECRET` is used server-side; `AUTH0_SECRET`/`SESSION_SECRET` sign sessions.

## Deployment

1. Push the repository to GitHub/GitLab and import it into Vercel, or run `npx vercel` in the project directory.
2. Set `BLOB_READ_WRITE_TOKEN` for **Production** (and Preview if needed) in **Project Settings → Environment Variables**. Add `BLOB_ACCESS=public` only if your store is public. Set **`SESSION_SECRET`** (falls back to `AUTH0_SECRET`); optional **`LEGACY_OWNER_SUB`**.
3. `vercel.json` uses `npm run build`, serves `dist/` and rewrites client routes to `index.html`. `/api/tracks`, `/api/upload`, `/api/config` and `/api/stream` are served by the functions in `api/`.
4. Deploy with `npx vercel --prod` or through Git integration.

> GitHub Pages hosts static files only, so it cannot run the server-side Blob API routes. If you use GitHub Pages, point the client API at a separately deployed instance of the API; Vercel is the recommended deployment target.

## Notes on the Firebase removal

Firebase Authentication, Firestore, Firebase Storage, `react-redux-firebase`, `redux-firestore`, Redux and their environment/config files have been removed. The previous Google sign-in gate is no longer required: all tracks live in the single Blob-backed library, filtered per signed-in user.
