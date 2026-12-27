# Nostalgic Tunes

A cloud music player. Connect Google Drive, Dropbox, or OneDrive, pick the audio files you want, and listen. Nothing is uploaded to the app and no backend is required. The app is a static site that runs entirely in the browser.

## Features

- **Google Drive, Dropbox, and OneDrive** as sources: browse folders, search audio by file name, multi-select, and preview files. Each provider is connected separately.
- **Import by reference.** Songs are stored as references to cloud files, along with metadata and cover art pulled from the file's header. The audio is never copied or stored.
- **Library** with list and grid views, search, sorting, favorites, and removal from the library (the cloud file is never touched).
- **Playlists** with create, rename, delete, drag-to-reorder, play all, and shuffle. Playlists hold song IDs, not audio.
- **Queue**, recently played history, shuffle, repeat (off / all / one), playback speed, volume, Media Session controls, and keyboard shortcuts.
- **Dark UI** with responsive layouts for desktop and mobile.

## Requirements

- Node.js 22+ (Vite 8 requires Node 20.19+)
- npm 10+
- A Google Cloud project with an OAuth client ID, a Dropbox app key, and/or a Microsoft Entra app client ID for OneDrive (see below)

## Quick start

```bash
npm install
cp .env.example .env.local   # then set VITE_GOOGLE_CLIENT_ID, VITE_DROPBOX_APP_KEY, and/or VITE_ONEDRIVE_CLIENT_ID
npm run dev                  # http://localhost:5173
```

## Google Cloud setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. **Enable the API:** *APIs & Services → Library →* search for **Google Drive API** → *Enable*.
3. **Configure the consent screen:** *APIs & Services → OAuth consent screen*.
   - User type: **External** (or Internal for a Workspace org).
   - Add the scope `https://www.googleapis.com/auth/drive.readonly`.
   - While the app is in *Testing*, add your Google account(s) under **Test users**.
4. **Create the client ID:** *APIs & Services → Credentials → Create credentials → OAuth client ID*.
   - Application type: **Web application**.
   - **Authorized JavaScript origins:** add every origin the app is served from, for example `http://localhost:5173` and `https://your-domain.example`. Do not add a redirect URI. The token flow does not use one.
5. Copy the client ID into `.env.local` as `VITE_GOOGLE_CLIENT_ID=...`. Restart `npm run dev`, or rebuild for production.

The client ID is public, and it is meant to be shipped to the browser. **There is no client secret** in this app.

### OAuth scope and verification

- The app requests only `drive.readonly`. It can read files and folders, and it can never write, delete, or share them.
- `drive.readonly` is a **restricted** scope. While the OAuth app is in *Testing*, it works only for listed test users, and Google shows an "unverified app" warning. Before opening it to the public, submit the app for Google's verification, which includes a security assessment.

## Dropbox setup

1. Open the [Dropbox App Console](https://www.dropbox.com/developers/apps) and create an app with the **Scoped access** API and **Full Dropbox** access.
2. **Permissions:** enable `files.metadata.read`, `files.content.read`, and `account_info.read`, then click *Submit*. These are read-only scopes.
3. **Redirect URI:** under *Settings → OAuth 2 → Redirect URIs*, add every origin the app runs on with a trailing slash, for example `http://localhost:5173/` and `https://your-domain.example/`. Sign-in redirects to Dropbox and back to this URI.
4. Copy the **App key** into `.env.local` as `VITE_DROPBOX_APP_KEY=...`. Restart `npm run dev`, or rebuild for production.

The app key is public. Dropbox uses PKCE, so **there is no client secret** in this app.

## OneDrive setup

1. Open the [Microsoft Entra admin center](https://entra.microsoft.com/) and go to *Identity → Applications → App registrations → New registration*.
2. **Supported account types:** choose *Accounts in any organizational directory and personal Microsoft accounts* (this matches the `common` endpoint the app uses).
3. **Redirect URI:** choose platform **Single-page application (SPA)** and add every origin the app runs on with a trailing slash, for example `http://localhost:5173/` and `https://your-domain.example/`.
4. **API permissions:** add the Microsoft Graph delegated permissions `Files.Read`, `User.Read`, and `offline_access`. These are read-only, apart from `offline_access`, which allows a refresh token. Admin consent is not needed for personal accounts.
5. Copy the **Application (client) ID** into `.env.local` as `VITE_ONEDRIVE_CLIENT_ID=...`. Restart `npm run dev`, or rebuild for production.

The client ID is public. OneDrive uses PKCE with the SPA platform, so **there is no client secret** in this app.

### OneDrive token handling

- Sign-in uses OAuth2 Authorization Code with PKCE, with a full-page redirect to Microsoft and back to the app's root URL.
- Microsoft rotates refresh tokens. When a new one is returned, the saved copy is updated.
- Microsoft limits refresh tokens for single-page apps. If you do not use the app for a while, the saved connection can expire, and the app asks you to reconnect.
- Disconnecting clears the saved connection in this browser. Microsoft provides no token revocation endpoint for single-page apps, so the grant remains in your Microsoft account. You can remove it at [account.live.com/consent/Manage](https://account.live.com/consent/Manage) (personal) or in *My Apps* (work or school).

### Dropbox token handling

- Sign-in uses OAuth2 Authorization Code with PKCE and requests offline access. The browser is redirected to Dropbox and returned to the app's root URL, where the code is exchanged for tokens.
- The refresh token is saved in IndexedDB with the account record, so the app stays connected across reloads. The short-lived access token (about four hours) is kept in memory and renewed with the refresh token. If Dropbox rejects the refresh token, the saved token is cleared and you are asked to reconnect. Network errors do not clear it.
- Google Drive issues no refresh token in this flow. The access token (about one hour) is kept in `sessionStorage`, so a page refresh in the same tab keeps you connected until it expires. Closing the tab clears it. When a saved Google Drive session has expired (on load or during a request), a floating alert pops up with a **Reconnect** button; the click triggers Google sign-in with your saved email as a hint so browsers do not block the popup. You can also dismiss the alert and reconnect later from *Cloud Storage* or Settings. After a page load with no token in `sessionStorage`, the app does not reconnect automatically; use the alert or click Reconnect to play.
- The PKCE verifier and state live in `sessionStorage` only for the duration of the redirect.

## How it works

| Area | Implementation |
| --- | --- |
| Google sign-in | Google Identity Services token model (`accounts.google.com/gsi/client`), with no backend |
| Dropbox sign-in | OAuth2 Authorization Code with PKCE (`src/providers/dropbox-auth.js`), redirect flow, no backend or client secret |
| OneDrive sign-in | OAuth2 Authorization Code with PKCE against Microsoft identity platform (`src/providers/onedrive-auth.js`), redirect flow, no backend or client secret |
| Access token | Kept in memory only. Google: about one hour, refreshed silently when possible. Dropbox: about four hours, refreshed with the in-memory refresh token. OneDrive: about one hour, refreshed with the in-memory refresh token |
| Persisted data | IndexedDB (`nostalgic-tunes`): songs, playlists, and each connected account's name and email. Dropbox and OneDrive refresh tokens are also stored, so those connections survive a reload |
| OneDrive access | `src/providers/onedrive.js`: the same adapter methods, using Microsoft Graph (`/me/drive/root/children`, `/me/drive/root/search`, `/me/drive/items/{id}/content`, `/me`) |
| Drive access | `src/providers/google-drive.js`: `listChildren`, `searchFiles`, `getFileMetadata`, `readHeader`, `getPlaybackSource`, `getAccount` |
| Dropbox access | `src/providers/dropbox.js`: the same adapter methods, using the Dropbox API (`files/list_folder`, `files/search_v2`, `files/download`, `users/get_current_account`) |
| Provider registry | `src/providers/registry.js` lists providers, their status, and the env variable each one needs |
| Playback | The full file is downloaded with the bearer token into an in-memory object URL, which is revoked when the track changes |
| Queue and library state | Track IDs only. The queue is restored against the library on reload |

### Playback limitations

- **Full-file download.** Playback starts after the whole file has downloaded to browser memory. A large lossless file may take a few seconds to start. Chunked streaming (MediaSource) would reduce this but is not implemented.
- **Nothing is cached.** The app does not keep audio on disk or in Cache Storage. A reload requires downloading a track again to play it.
- **Restored sessions.** After a reload, the library and playlists are still there. Playback needs an active Drive session, so the app asks you to reconnect when the in-memory token is gone.
- **Header-only metadata.** On import, the app reads the first 2 MB of each file for embedded tags and cover art. Tags stored after 2 MB are missed and fall back to the file name. Drive's own audio metadata is used when Drive has indexed the file.
- **Duration.** Drive provides duration for many files. For the rest, the duration appears after the track first loads.
- **Browser formats.** Playback depends on what the browser supports. FLAC and OGG are not supported in every browser. The app shows a message when a format cannot play.
- **Drive quotas.** Google limits how much a user can download per day. Heavy use can hit those limits, and the app reports the error.

## Data and privacy

- Your library is stored **only in this browser** (IndexedDB). There are no accounts and no server-side storage. Clearing site data removes the library and playlists. Connecting a different browser or device starts with an empty library.
- Disconnecting Google Drive or Dropbox revokes the app's access and keeps the songs in your library. Playing them again requires reconnecting. *Cloud Storage* can remove cloud songs from the library.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Seek back / forward 5 seconds |
| `↑` / `↓` | Volume up / down |
| `M` | Mute / unmute |
| `N` / `P` | Next / previous track |
| `S` | Toggle shuffle |
| `R` | Cycle repeat (off → all → one) |

Shortcuts are ignored while typing in a form field.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server on `http://localhost:5173` |
| `npm run build` | Static production build in `dist/` |
| `npm run preview` | Preview the production build |
| `npm test` | Unit tests (`node --test`) |
| `npm run lint` | ESLint with zero warnings allowed |

## Deployment

The app is a static site, deployed to **Cloudflare Workers** with static assets. Live: https://nostalgic-tunes.magumparacarlanthony.workers.dev

`wrangler.jsonc` serves `dist/` and falls back to `index.html` for unknown paths (`not_found_handling: "single-page-application"`), so deep links like `/library` and `/playlists/<id>` work on refresh.

### Deploy with Wrangler

```bash
npx wrangler login          # first time only
npm run build               # bakes VITE_GOOGLE_CLIENT_ID, VITE_DROPBOX_APP_KEY, and VITE_ONEDRIVE_CLIENT_ID from .env.local into dist/
npx wrangler deploy
```

`VITE_GOOGLE_CLIENT_ID`, `VITE_DROPBOX_APP_KEY`, and `VITE_ONEDRIVE_CLIENT_ID` are read at build time, so rebuild after changing them.

### Authorize the origin with Google

Every origin the app runs on must be listed in the OAuth client's **Authorized JavaScript origins**, or Connect Google Drive fails with an origin error:

- `http://localhost:5173` for local development
- `https://nostalgic-tunes.magumparacarlanthony.workers.dev` for the Cloudflare deployment
- Your custom domain, if you add one

### Custom domain

Add a custom domain in the Cloudflare dashboard (*Workers & Pages → nostalgic-tunes → Settings → Domains & Routes*), then add it to the OAuth origins, to the Dropbox redirect URIs (as `https://your-domain/`), and to the OneDrive SPA redirect URIs (as `https://your-domain/`).

### Other hosts

The output in `dist/` works on any static host (Netlify, Cloudflare Pages, GitHub Pages, S3). Configure the host to rewrite unknown paths to `index.html`, and add its origin to the OAuth client.

## Project structure

```
src/
  context/        cloud (Drive and Dropbox connections), library (songs + playlists), music-player
  providers/      google-drive, dropbox, and onedrive adapters, Dropbox and OneDrive PKCE auth, shared PKCE helpers, error types, provider registry
  lib/            IndexedDB wrapper, Drive query helpers, song builder, tag reader, concurrency
  components/     cloud browser, player, song cards, playlist dialog, UI primitives
  pages/          home, library, playlists, favorites, recent, cloud, settings
tests/            node:test unit tests for helpers, the Drive adapter, and playlist logic
```

## Known limitations

- Google Drive, Dropbox, and OneDrive are implemented.
- Refresh tokens are stored in browser IndexedDB, so anyone with access to this browser profile can use the saved Dropbox or OneDrive connection. Disconnect them on shared computers.
- OneDrive disconnect is local only. The grant stays in the Microsoft account until you remove it there (see OneDrive setup).
- OneDrive playback and tag reading go through Graph's `/content` endpoint, which redirects to a pre-authenticated download URL. Browser CORS for that redirect and for `Range` requests has not been verified against a live Microsoft account. If playback or tags fail, check the browser console for a blocked request.
- Google's silent token renewal during playback, after the one-hour token expires, can be blocked by the browser's popup blocker. In that case use the **Reconnect** button in the expired-session alert (or reconnect from *Cloud Storage*).
- Dropbox's Range support on downloads and browser CORS for `Range` and `Dropbox-API-Arg` have not been verified against a live account. If tags stop loading, check the browser console for a blocked preflight.
- Playback is full-file, not streamed. Large files take longer to start.
- Library data is per browser. There is no sync between devices.
- Drive's restricted scope needs Google verification before public release.
- Browser playback depends on codec support. Some formats may not play in some browsers.
- Playback has not been verified against live Google credentials and real Drive files in this project. Verify it yourself after configuring the client ID.
