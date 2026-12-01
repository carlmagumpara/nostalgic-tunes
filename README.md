# Nostalgic Tunes

A responsive music library and MP3 player built with **React, Vite, Tailwind CSS and JavaScript (JSX)**. The interface uses a dark, glassy Tailwind design system with reusable UI components. Audio files and artwork are stored in **Vercel Blob** through server-side API routes — there is no Firebase dependency.

## Features

- Sign in with Auth0 and keep a **private library**: every upload is tagged with your account and only you can list, play or delete it
- Upload MP3, M4A, MP4, WAV, AAC or OGG files with drag & drop, ID3 metadata extraction, artwork detection and per-file upload progress
- Store tracks in Vercel Blob; track metadata (title, artist, album, genre, filename, URL, size, MIME type, upload date) lives in a JSON manifest in the same store
- Browse the library and filter by artist, album or genre
- Custom player with play/pause, previous/next, seek, volume/mute, playback speed, shuffle, three repeat modes, queue reordering, media-session controls and keyboard shortcuts
- Playback state (queue, track, volume, speed, shuffle and repeat) is persisted locally and restored on reload; a playing track always starts from the beginning
- Graceful empty, buffering and error states

## Requirements

- Node.js 20.19+ (Node 22/24 recommended — required by Vite 8)
- npm 10+
- A Vercel Blob store (public or private access)
- An Auth0 tenant with a Single Page Application and an API identifier (audience)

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

## Auth0 setup

The app uses Auth0 for sign-in and gives each account its own private library.

1. In the [Auth0 dashboard](https://manage.auth0.com/), create an **Application** of type **Single Page Application**.
2. Under **Settings → URIs**, add your origins and callback/logout URLs (no wildcard callbacks):
   - Allowed Callback URLs: `http://localhost:5173`, plus your Vercel production and preview URLs.
   - Allowed Logout URLs: `http://localhost:5173`, plus your Vercel URLs.
   - Allowed Web Origins: `http://localhost:5173`, plus your Vercel URLs.
3. Create an **API** in Auth0 and give it an identifier (for example `https://nostalgic-tunes`). This identifier is the **audience**. Enable **RBAC / offline access** settings only if you need them; the SPA requests `openid profile email`.
4. In the Application's **Advanced Settings → OAuth**, enable refresh token rotation if you want persistent sessions (the SDK uses refresh tokens with a silent-auth fallback).
5. Copy these values into `.env.local` for development and into **Project Settings → Environment Variables** on Vercel for Production and Preview:

   ```env
   VITE_AUTH0_DOMAIN=your-tenant.auth0.com
   VITE_AUTH0_CLIENT_ID=...
   VITE_AUTH0_AUDIENCE=https://nostalgic-tunes
   AUTH0_DOMAIN=your-tenant.auth0.com
   AUTH0_AUDIENCE=https://nostalgic-tunes
   SESSION_SECRET=<output of: openssl rand -base64 32>
   ```

   The `VITE_` variables are public by design (domain, client id and audience are not secrets). `SESSION_SECRET` must be a long random string: it signs the httpOnly cookie that authenticates media requests, because `<audio>` elements cannot send an `Authorization` header.

6. Uploads are stored under `musics/<ownerKey>/…` and `covers/<ownerKey>/…`, where `ownerKey` is a stable hash of the Auth0 `sub`. The manifest also records the owner, and both the path prefix and the manifest are checked on every list, delete and stream request.

   Tracks uploaded before Auth0 was enabled have no owner. To keep them visible to one account, set `LEGACY_OWNER_SUB` to that user's Auth0 `sub` (Production and Preview). Otherwise they stay hidden until re-uploaded.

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
| `GET /api/config` | Returns the configured store access mode (`private` or `public`) |
| `GET /api/session` | Returns the signed-in user (401 when signed out) |
| `POST /api/session` | Verifies an Auth0 access token and sets the httpOnly session cookie |
| `DELETE /api/session` | Clears the session cookie on sign-out |
| `POST /api/upload` | Issues short-lived client upload tokens via `handleUpload`; validates path, MIME type and size |
| `GET /api/stream?path=…` | Streams audio/artwork from a private store with Range support; redirects for public stores |
| `GET /api/tracks` | Reads the track manifest from Blob |
| `POST /api/tracks` | Appends uploaded track metadata to the manifest |
| `DELETE /api/tracks?id=<id>` | Deletes the audio and cover blobs and removes the metadata entry |

Uploads go directly from the browser to Vercel Blob using a client token, so large MP3s are not limited by Function request body size, and progress can be reported accurately. Blob assigns a unique suffix to every upload, so retries never collide; saving metadata upserts by track id and removes superseded blobs.

The app requires Auth0 sign-in. Access control is enforced server-side, so changing the client cannot expose another user's tracks.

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

## Deployment

1. Push the repository to GitHub/GitLab and import it into Vercel, or run `npx vercel` in the project directory.
2. Set `BLOB_READ_WRITE_TOKEN` for **Production** (and Preview if needed) in **Project Settings → Environment Variables**. Add `BLOB_ACCESS=public` only if your store is public. Add the six Auth0 variables from the [Auth0 setup](#auth0-setup) section to the same environments.
3. `vercel.json` uses `npm run build`, serves `dist/` and rewrites client routes to `index.html`. `/api/tracks`, `/api/upload`, `/api/config` and `/api/stream` are served by the functions in `api/`.
4. Deploy with `npx vercel --prod` or through Git integration.

> GitHub Pages hosts static files only, so it cannot run the server-side Blob API routes. If you use GitHub Pages, point the client API at a separately deployed instance of the API; Vercel is the recommended deployment target.

## Notes on the Firebase removal

Firebase Authentication, Firestore, Firebase Storage, `react-redux-firebase`, `redux-firestore`, Redux and their environment/config files have been removed. The previous Google sign-in gate has been replaced by Auth0, and tracks are stored in separate per-user libraries in the same Blob-backed manifest.
