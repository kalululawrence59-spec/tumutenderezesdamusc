# Tumutendereze SDA Music

Seventh-day Adventist sacred music and video streaming web application built with React, TypeScript, Vite, Tailwind CSS, Express, and Firebase (Firestore + Authentication).

---

## Project Structure

- `src/` — React frontend application (`App.tsx`, `main.tsx`, `index.css`)
  - `src/components/` — UI components (`VideoPlayerModal.tsx`, `AdminDashboard.tsx`, `AdminAdsTab.tsx`, `Navbar.tsx`, `HeroSlider.tsx`, `MovieSection.tsx`, `CommunityFeed.tsx`, `SabbathAlertSection.tsx`, `DatabaseExplorer.tsx`, `FirebaseLinkGenerator.tsx`, etc.)
  - `src/context/` — React contexts (`AuthContext.tsx`, `MovieContext.tsx`, `AdsContext.tsx`)
  - `src/services/` — Media storage, cloud blob chunk streaming/recovery, recommendations, Sabbath sunset calculations (`videoStorage.ts`, `recommendationEngine.ts`, `sabbathSunset.ts`)
  - `src/firebase/` — Firebase SDK initialization & quota protection (`config.ts`)
  - `src/data/` & `src/types/` — Seed catalog metadata & TypeScript types
- `public/` — Static public assets, PWA manifest (`manifest.json`), service worker (`sw.js`), `.htaccess`, `ads.txt`, logos, and icons
- `server.ts` — Express server providing Vite dev middleware / production static serving, HTTP 206 byte-range video/audio streaming, upload/download/delete endpoints, persistent Firestore `media_blobs` proxy & hydration, catalog fallback (`/api/catalog`), sitemap, and ZIP exports
- `firebase-applet-config.json` — Firebase project configuration (public Web SDK config)
- `firestore.rules` & `firebase-blueprint.json` — Firestore security rules and schema blueprint
- `Dockerfile` & `.dockerignore` — Container build configured for Google Cloud Run (port `3000`)
- `DOMAIN_SETUP.md` — Custom domain, Cloud Run mapping, and Cloudflare / Namecheap DNS setup guide

---

## Environment Variables

Copy `.env.example` to `.env` when running outside Google AI Studio and set your runtime values (never commit `.env` with real secrets):

```bash
cp .env.example .env
```

Variables in `.env.example`:
- `GEMINI_API_KEY` — Gemini API key (configured via server environment / AI Studio Secrets)
- `APP_URL` — Public application origin URL

---

## Install Dependencies

```bash
npm install
```

---

## Run Locally (Development)

Starts the Express server with Vite middleware on `http://localhost:3000`:

```bash
npm run dev
```

Verify TypeScript types:

```bash
npm run lint
```

---

## Build for Production

Generates the optimized production bundle in `dist/`:

```bash
npm run build
```

Run production server (requires `dist/` built first):

```bash
NODE_ENV=production npm start
```

---

## Deploying to Google Cloud Run

Deploy directly from source using the included `Dockerfile`:

```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

gcloud run deploy tumutendereze-sda-music \
  --source . \
  --region europe-west2 \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --memory 1Gi
```

See `DOMAIN_SETUP.md` for mapping custom domains (`tumutenderezesdamusic.site` and `www.tumutenderezesdamusic.site`), configuring DNS/Cloudflare, and adding authorized domains in Firebase Authentication.

---

## Static Hosting Deployment (e.g. `tumutenderezesdamusic.site`)

1. Run `npm run build`.
2. Upload the contents of `dist/` (which includes `index.html`, `assets/`, `.htaccess`, icons, and service worker) to your web host root (such as `htdocs/`).
3. On static hosts without the Node Express backend, `src/services/videoStorage.ts` (`loadCloudMediaBlobUrl`) and `src/components/VideoPlayerModal.tsx` automatically assemble and cache Firestore `media_blobs` audio/video chunks in the browser so tracks stream and download reliably.

---

## Firebase & Security Rules

Deploy updated Firestore rules with Firebase CLI if needed:

```bash
firebase deploy --only firestore:rules
```
