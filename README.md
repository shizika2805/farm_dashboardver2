#  crop monitoring for bitter gourd, chili, and tomato

A Next.js + PostgreSQL (Drizzle) app with a simple, large-type interface in light and dark mode.

## Screens

- **Log in / Create account** — farm name (username), full name, password. A demo farm is available without an account.
- **Dashboard** — greeting, date and time, 7-day scan-trend estimate, live camera, crop health summary, and AI findings with possible causes and suggested checks.
- **Drone live view** — live camera detection with a deliberate **Save observation** action, plus Capture, Record, crop selector, GPS map, and drone battery.
- **Crop health** — one card per crop, health-over-time chart, and low / moderate / high risk levels.
- **History & predictions** — printable farm monitoring report, history and trend chart, scan table, saved photos and recordings.
- **Settings** — account, camera and model connection, help centre, log out.

## What is real and what is not

- The live view is always a real camera. There is no sample picture and no made-up boxes.
- Phone/laptop GPS is saved with each scan when the browser reports a good fix (100 m or better). A drone can send GPS with `ml/drone_agent.py`.
- Two model paths are included: the YOLO detector in `ml/serve.py` using `ml/weights/best.pt`, and the TFLite crop classifiers in `ml/serve_classifiers.py` using `ml/models/`. The web app uses whichever model server is configured by `MODEL_SERVER_URL`.
- The demo farm's scan history is made up. Real accounts start empty.
- The 7-day outlook is a straight-line trend estimate from past scan results. It does not use weather data and is not a tested disease forecast. Daily estimates are saved with a model version when enough scan history exists, then checked against later observations.
- Live YOLO detections use the farmer's confidence setting and leaf-region check. Raise the threshold to reduce uncertain results; lower it if clear leaves are being missed. Verify settings against labeled farm photos before relying on results.
- The TFLite classifier abstains when its leading class score is within 8 percentage points of the runner-up by default (`CLASS_MIN_MARGIN` in the model server can adjust this). This is an uncertainty guard, not a measured accuracy improvement.
- Compare live YOLO results with labeled, held-out photos using `ml/evaluate.py`; evaluate the TFLite crop classifiers with `ml/evaluate_classifiers.py`. Public training photos alone do not establish field accuracy. Evaluate short-term trends against exported scans with `ml/evaluate_forecast.py <exported-scan-report.csv>`.
- **Save observation** stores the camera frame in History before classification completes, so the evidence remains available when the model is unavailable or uncertain. A scan row is still created only for classifiable results.
- If a photo or recording cannot reach the server, this browser keeps it in IndexedDB for the signed-in farm and retries when online. Keep the same browser profile until the pending upload banner clears.

**Making it real (data, GPS, deployment): read [GUIDE.md](GUIDE.md).**

## Run it

```sh
npm install
npx drizzle-kit push
npm run dev
```

The dev server listens on port 3000 and all network interfaces so a phone on the same Wi-Fi can connect.

`DATABASE_URL` is required. `MODEL_SERVER_URL` and `MODEL_SERVER_TOKEN` are optional (see `.env.example`). Health check: `/api/health`.

## Mobile and offline use

The dashboard is installable as a web app on supported phones when served over HTTPS. Open it in the phone browser and choose **Install app** or **Add to Home Screen**. The mobile layout uses a bottom navigation bar. After the dashboard has loaded while online, its app shell and the last farm data loaded on that device can be reopened offline for read-only viewing. The cached farm data is cleared when the user logs out. Scan classification and model detection remain network-only; requested photos and recordings can queue locally for later upload. A local Wi-Fi connection to the Raspberry Pi can still work without internet if the dashboard and model services are reachable on that network. A plain `http://192.168.x.x` LAN address is not a secure context on Android, so the browser will block service workers there; use an HTTPS URL to install and open the dashboard offline.

For full operation without internet over the Raspberry Pi hotspot, run the dashboard, PostgreSQL, and model server locally and connect the phone and Pi to that hotspot. See **Run the complete dashboard without internet** in [GUIDE.md](GUIDE.md). This local-network mode uses the live LAN server; it is separate from reopening a cached PWA with all networks disconnected.

## Check it

```sh
npm run typecheck
npm run test:unit
npx playwright install chromium
# Start the app, then run in another terminal:
TEST_BASE_URL=http://localhost:3000 npm run test:smoke
```

The ML tests cover uncertainty handling and forecast evaluation. The smoke checks cover login rendering and component health. Test the camera, database, model and Pi together before deployment; see [docs/maintenance.md](docs/maintenance.md).

## Where things are

- `src/screens/farm-app.tsx` — pages and navigation
- `src/components/camera.tsx` — live camera, capture, record, detection overlay
- `src/app/globals.css` — all styling and themes
- `src/app/api/detect` — live picture → your model → saved results
- `src/app/api/device` — results from a Raspberry Pi
- `src/app/api/health` and `src/app/api/predictions` — component diagnostics and saved forecast snapshots
- `src/lib/model.ts` — the one place the model server is called
- `ml/` — dataset download, training, model server, Raspberry Pi agent
- `hardware/gps_sender.py` — Raspberry Pi GPS sender with retry backoff
- `scripts/backup-postgres.sh` — protected PostgreSQL backup with retention

## Credits

Login photo by Efrem Efre via Pexels. Map tiles © OpenStreetMap contributors. Inter typeface, hosted locally.

### Farm setup upgrade

New accounts complete the introduction and set up a first farm before opening the dashboard. Existing accounts keep access; no existing farm records are removed. Before running this version against an existing database, back it up and apply the additive `scripts/migrations/2026-setup.sql` followed by `scripts/migrations/2026-multiple-farms.sql` to the intended PostgreSQL database, then restart the app. Check the target carefully; do not run database changes against an unconfirmed database. Each account can add farms and switch between them from the dashboard. Existing scans, photos and predictions remain with the original farm. New observations, including drone uploads, go to the currently selected farm; this selection is shared by the account.

Drawing a boundary needs map tiles from either the internet or the local offline tile server at port 8081 with coverage of the farm. The initial map view is the existing Rodriguez coverage, not the farmer's detected location. Move the map to the farm before adding boundary points. "My location" depends on browser location permissions and generally needs HTTPS on a phone. The map, camera, GPS and saved setup must be tested on the actual Raspberry Pi hotspot before relying on offline operation.

### Preparing the Pi update

These steps change the database. Run them only on the Pi after confirming `DATABASE_URL` points to the intended database; never paste that URL or its password into chat. Check `node --version`: this version of Next.js requires Node.js 20.9 or later. Install the PostgreSQL client tools (`pg_dump`, `pg_restore` and `psql`) on the Pi if they are missing. Install the app dependencies on the Pi while internet is available, or use a complete Pi-compatible offline package cache. These tools and dependencies do not require internet at runtime once installed.

1. Back up the database with `scripts/backup-postgres.sh`. Keep a second copy on another device, and check the printed dump path with `pg_restore --list <dump-file>`. Do not proceed if backup or verification fails.
2. With the same confirmed `DATABASE_URL` in the environment, apply both additive migrations, in order: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/migrations/2026-setup.sql`, then `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/migrations/2026-multiple-farms.sql`. The second migration assigns existing records to the original farm.
3. Deploy the updated code, build it with `npm run build`, and restart the application. Test login, registration, recovery and farm setup on the Pi. The model, camera, GPS and map tile server must also be available locally for offline use.

The account integration test creates test accounts and farm records. Run `npm run test:auth-integration` only against an application connected to a **disposable test database**, with `TEST_BASE_URL` set to that test application and `ALLOW_TEST_ACCOUNT_WRITES=disposable`. Never run it on the real farm database.

The multiple-farm integration test creates and removes accounts and records. Run `node tests/multiple-farms.integration.cjs` only against a disposable database and application, with `DATABASE_URL`, `TEST_BASE_URL`, and `ALLOW_TEST_ACCOUNT_WRITES=disposable` set. Never use the real farm database for this test.
