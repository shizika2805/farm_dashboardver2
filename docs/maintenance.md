# Look UpDrone system and maintenance notes

## Components and data flow

| Component | Location | Responsibility |
|---|---|---|
| Camera and capture UI | `src/components/camera.tsx` | Opens a browser or Pi stream, draws live results, saves photos and clips. |
| Camera API | `src/app/api/camera/route.ts` | Authenticates the dashboard and proxies the configured Pi stream. |
| Detection API | `src/app/api/detect/route.ts` | Validates frames, calls the configured model, stores requested evidence, then writes classifiable scans. |
| Model adapter | `src/lib/model.ts` | Keeps the dashboard response contract stable across model servers. |
| YOLO service | `ml/serve.py` | Loads `MODEL_PATH`, applies leaf checks and confidence thresholds, and returns normalized boxes. |
| TFLite service | `ml/serve_classifiers.py`, `ml/pipeline.py` | Loads crop models from `ml/models/labels_map.json`; abstains when class scores are too close. |
| GPS and device link | `hardware/gps_sender.py`, `/api/device` | Sends GPS to the server and stores telemetry and device scan records. |
| Dashboard and trends | `src/components/`, `src/lib/analytics.ts` | Summarizes crop scans, displays history and computes the short-term trend estimate. |
| Database | `src/db/schema.ts` | Defines accounts, settings, scans, captures, training images, telemetry and saved forecast snapshots. |

## API contracts

| Route | Method | Purpose |
|---|---|---|
| `/api/detect` | `POST` | Accepts a JPEG data URL, crop context, optional record flag and idempotency ID. Returns normalized detections and an evidence ID when recorded. |
| `/api/captures` | `GET`, `POST`, `DELETE` | Serves, saves and deletes the signed-in user's media. `/api/farm` supplies the media list; `clientId` makes retried uploads idempotent. |
| `/api/device` | `GET`, `POST` | Reads latest telemetry or accepts a bearer-token protected Pi update. Device scans and telemetry are written in one transaction. |
| `/api/farm` | `GET`, `PATCH` | Loads the authenticated farm data and updates account/farm settings. |
| `/api/predictions` | `GET`, `POST` | Reads saved forecast snapshots or stores the current 7-day estimates from historical scans. Demo data is never persisted as a real forecast. |
| `/api/health` | `GET` | Reports database, model server, Pi camera stream and drone telemetry status without returning credentials or service URLs. |

All user data APIs use the existing session checks. The device write route uses the per-farm device token. Do not remove or rename a route without checking its dashboard, device and deployment callers.

## Data tables

- `farm_users`, `farm_sessions`, `password_reset_tokens`: accounts and authentication.
- `farm_settings`: selected crop, confidence, camera stream and paired-device token hash.
- `crop_scans`: classified monitoring observations, timestamps, GPS, source, confidence and optional `capture_id` linking the result to its evidence image. Deleting an image keeps the scan and clears that link.
- `farm_captures`: JPEG/PNG/WebM evidence. Retry IDs prevent duplicate media; `scans_saved` marks whether a requested observation's classified rows were committed.
- `dataset_images`: user-labeled training images and splits.
- `drone_telemetry`: latest device battery, GPS, speed, altitude and detections.
- `crop_prediction_snapshots`: daily issued estimate per crop and target date, including sample coverage and model version. Later scans are compared with these stored estimates in History.

After schema changes, review the Drizzle diff and apply it to the intended database with `npm run db:push`. Back up first. Do not point this command at production until the resulting change has been reviewed.

## Model changes and evaluation

- Keep the API response shape (`detections`, crop, status, confidence, disease and normalized box) stable when replacing a model.
- YOLO uses `MODEL_PATH`, `MIN_CONF`, `SELECTED_MIN_CONF`, and `MODEL_IMGSZ`.
- TFLite model and label paths are declared in `ml/models/labels_map.json`; `CLASS_MIN_MARGIN` controls the uncertainty margin in percentage points.
- Run `python ml/evaluate.py <held-out-testset> [confidence]` for YOLO and `python ml/evaluate_classifiers.py <held-out-testset>` for TFLite on labeled photos from plants/days excluded from training. Include a `negative/` folder for false-positive rate.
- Export scan history and run `python ml/evaluate_forecast.py <exported-scan-report.csv>` to compare historical 7-day estimates with later scanned outcomes. Missing scan days and unknown classifications are excluded.
- Do not describe a threshold adjustment as an accuracy improvement until held-out measurements support it. Keep model weights, label maps and their evaluation reports versioned together.

## Offline storage, synchronization and recovery

- Photos and recordings are stored server-side in `farm_captures` after a successful API response.
- If a save request cannot reach the server, the browser stores the media in IndexedDB under the signed-in user ID. It retries after connectivity returns and every 30 seconds while the app is open. The dashboard shows the pending count. Keep the same browser profile until the banner clears.
- Pi GPS transmission retries with a bounded 2–30 second backoff and reports link recovery in its process log. The server marks telemetry older than 45 seconds as stale.
- Create an encrypted/off-device copy of the database backups. Database dumps include scan rows and media data.
- Run `DATABASE_URL=... scripts/backup-postgres.sh`. Set `LOOKUPDRONE_BACKUP_DIR` to a protected disk and `LOOKUPDRONE_BACKUP_RETENTION_DAYS` to the desired local retention. Verify a dump with `pg_restore --list <backup.dump>`.
- Restore to a separate empty database first and validate it before changing the app's `DATABASE_URL`. A dump on the same disk is not protection against disk loss.

Example daily cron entry (set `DATABASE_URL` through a protected environment file, not in the crontab itself):

```cron
15 2 * * * cd /path/to/farm_dashboard && scripts/backup-postgres.sh >> /var/log/lookupdrone-backup.log 2>&1
```

## Diagnostics and testing

- Settings → System status checks the database, configured model server, configured Pi stream and drone heartbeat.
- Browser-held photos show a pending sync count. The live view reports camera/model errors; the Pi sender reports GPS fix and data link errors.
- History supports search plus crop, classification and date filters. Opening a linked scan shows its saved image when that evidence is still available.
- Server API, model and camera failures emit structured diagnostic events with component names and safe error categories. Logs deliberately omit credentials, images and raw service URLs.
- `npm run typecheck` checks the dashboard and API types.
- `npm run test:unit` runs pipeline uncertainty, forecast evaluation and dashboard analytics unit tests.
- With the app running, `TEST_BASE_URL=http://localhost:3000 npm run test:smoke` checks the login page and component-health API. Full camera and drone tests still require the actual camera, model, database and Pi.

### Hardware acceptance matrix

Run these checks with the Pi and a real farm account before field use. Record the date, model file/hash, crop, camera, GPS availability and any error. Do not use demo scans as evidence.

| Condition | Expected behavior |
|---|---|
| Camera, model, database and GPS available | Live view responds; a saved observation creates a gallery photo and classifiable scan with a fresh GPS point. |
| No leaf or ambiguous model class | UI says Needs review; the photo is kept; no confirmed disease scan is written. |
| Model service stopped | Camera remains available; requested photo is saved; model status shows unavailable; recover the model without restarting the drone. |
| Dashboard connection lost during capture | Local pending count appears; after connection returns, upload syncs and clears the count. Retrying must not create duplicate media. |
| GPS fix lost or older than 45 seconds | A scan may be saved without GPS; stale location must not be attached. |
| Camera stream unplugged | Live view reports a camera error; system status reports the Pi stream unavailable; reconnecting the feed restores operation without an unnecessary Pi reboot. |
| Database unavailable | API reports an error; requested media remains queued locally when possible; no success notice is shown for an unsaved scan. |
| Restored database backup | Restore to an isolated database, verify scans, captures, users and snapshots, then point a test app instance at it. |

## Version control practice

1. Keep `.env*`, model-server secrets, local backups, virtual environments and build output out of commits. Start from `.env.example` and keep secrets in a protected deployment environment.
2. Commit one reviewable component change at a time. Include schema and API changes together, and document the required schema push.
3. Record the model file hash, label-map revision and held-out evaluation report when updating weights.
4. Run typecheck and unit tests before committing; run smoke/integration checks when the local services are available.
5. Keep database backups outside the Git checkout and test restoration separately.
