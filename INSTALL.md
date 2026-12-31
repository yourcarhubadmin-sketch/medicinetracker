# Medicine Tracker — Build & Install Guide

Offline-first medication tracker for **Ammi Jee** — Web, Android (Capacitor) and
Windows (Electron). See `DevDocument.md` for the full specification and
`ReadMe.md` for the prescription transcription.

## Prerequisites

- Node.js 18+ (20+ recommended)
- npm
- For Android builds: Android Studio + SDK (run `npm run setup` afterwards)
- For Windows desktop builds: no extra requirements

## Install

```bash
npm install
```

## Development

```bash
npm run dev            # Vite dev server on http://localhost:5173
npm run dev:electron   # same, inside the Electron shell (hot reload)
npm run test           # Vitest unit tests (schedule/intake/validation/backup/SQLite)
npm run test:e2e       # Playwright E2E (needs `npx playwright install chromium` once)
npm run typecheck      # tsc --noEmit
```

## Production build

```bash
npm run build          # typecheck + Vite build -> www/ (shared web bundle)
npm start              # run the Electron desktop app from www/
npm run build:win      # Windows installer + portable exe in dist/
npm run build:linux    # AppImage + deb in dist/
```

`www/` is the single build output consumed by **both** wrappers:

- Electron (`main.js` loads `www/index.html`)
- Capacitor (`webDir: "www"` in `capacitor.config.json`)

## Android

```bash
npm run build
npm run cap:add        # first time only: creates android/
npm run cap:sync       # copies www/ + plugins into the android project
npm run setup          # writes android/local.properties + launcher icons
cd android && .\gradlew assembleDebug
```

Or open Android Studio: `npm run cap:open`.

## Project layout (Phase 1-5)

```
src/
├── app/            App shell, router, init provider, PIN lock gate
├── components/     Dashboard widgets + shadcn-style UI primitives (ui/)
├── pages/          Home, Medicines, MedicineDetails, MedicineForm,
│                   History, Settings
├── services/       schedule / intake / medication / notification /
│                   reminder-scheduler / backup / validation
├── stores/         Zustand stores (medicines, intakes, settings)
├── database/       Schema, migrations, seed, repositories
│   ├── repositories/   storage-agnostic interfaces
│   ├── web/            IndexedDB implementation
│   ├── sqlite/         SQLite implementation (Electron desktop)
│   └── file-store.ts   persistence boundary (userData file via IPC)
├── adapters/       platform detection + notification adapters
│   ├── web/            web/Electron notifications
│   └── android/        Capacitor Local Notifications (Phase 2)
├── types/          domain model
├── utils/          dates, ids, occurrence keys, PIN hashing
└── styles/         Tailwind + theme tokens (light, large-text)
e2e/                Playwright E2E specs
tests/              Vitest unit tests for the core domain logic
android/            Capacitor Android project (gitignored, regenerate)
main.js             Electron main: window, tray, SQLite IPC (§6.4, §8)
preload.js          contextIsolation-safe bridge (db file + focus window)
```

## Phase status (DevDocument.md §17)

- [x] **Phase 1** — Core app: React UI, IndexedDB repository (web), medicine
      management (draft → active flow), daily dashboard, intake tracking with
      audit trail, weekly history + chart, calendar history with corrections,
      settings.
- [x] **Phase 2 (core)** — Android project scaffolded (`com.amijee.medicinetracker`),
      Capacitor Local Notifications adapter (stable occurrence-based
      notification ids, permission requests, cancellation, reboot via the
      plugin's boot receiver, exact alarms). APK build needs Android
      Studio/SDK on the build machine.
- [x] **Phase 3** — JSON backup export + validated import with confirmation,
      CSV history export, offline PWA build (service worker + manifest),
      in-app reminder scheduler (quiet hours + follow-ups + per-medicine
      control).
- [x] **Phase 4** — Desktop: SQLite storage (real SQLite engine via WebAssembly,
      persisted to `%APPDATA%/medicine-tracker/medicine-tracker.db`), system
      tray keeps reminders running when the window is closed, notification
      tap focuses the window, optional SHA-256-hashed PIN lock (§12).
- [x] **Phase 5** — Playwright E2E suite (`npm run test:e2e`), 54 unit tests,
      Windows installer build (`npm run build:win`). Signed releases require a
      code-signing certificate; Android APK requires the Android SDK.

## Cloud web app (Vercel + Supabase)

The same web build can run against a Supabase Postgres database so the whole
family shares one dataset in the browser (no install needed).

### One-time setup

1. **Create the database**: create a project at supabase.com, then open
   **SQL Editor** and run the contents of `supabase/schema.sql` (tables,
   unique dose-occurrence index, RLS policies).
2. **Create the family account**: Supabase dashboard → Authentication →
   disable "Confirm email" (for instant signup), then either sign up from the
   deployed app's login screen or add a user under Authentication → Users.
3. **Deploy to Vercel**: import the repo (Framework preset: Vite), and set
   the environment variables before the first build:
   - `VITE_SUPABASE_URL` = your project URL (Supabase → Settings → API)
   - `VITE_SUPABASE_ANON_KEY` = the anon/public key

`vercel.json` already pins the build command (`npm run build`) and output
directory (`www`). Or deploy from the CLI:

```bash
npm i -g vercel
vercel            # first deploy; set the two env vars in the dashboard
vercel --prod
```

### How the backends switch

- `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` present → web build uses
  Supabase (with the family login screen)
- Without them → fully offline: IndexedDB in browsers, SQLite on desktop,
  IndexedDB in the Android APK

## Important safety note (§9 + family request)

The prescription medicines are seeded **active with auto-assigned times**
derived from the transcribed frequency (1+1 = morning + bedtime; three
times = morning, noon, evening; SOS = manual) so the dashboard works
immediately. They remain marked **Unverified** - confirm doses, times and
durations with the doctor or pharmacist and adjust in Edit. The written
duration is informational: a medicine keeps appearing daily until it is
paused, discontinued or deleted.
