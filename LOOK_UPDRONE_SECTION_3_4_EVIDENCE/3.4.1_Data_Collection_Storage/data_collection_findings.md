# Data collection and storage findings

## Verified from source

The dashboard supports a browser camera acquired with `getUserMedia` (`src/components/camera.tsx:112-149`) and a Raspberry Pi stream option. The browser requests ideal 1280×720 video, then analysis frames are resized to 640 pixels wide and encoded as JPEG at quality 0.85 (`src/components/camera.tsx:203-219`). This is a requested/processing size, not evidence of the physical sensor's actual output resolution. Pi stream resolution depends on environment configuration in `hardware/pi_camera_stream.py`; do not attribute Camera Module 3 NoIR hardware or a sensor resolution based only on this repository.

The camera component posts a base64 JPEG frame to `/api/detect`. The route validates the payload, calls the configured model server through `src/lib/model.ts`, validates returned detections, and returns detections to the client (`src/app/api/detect/route.ts`; `src/lib/model.ts`). A record is persisted only when an observation is requested; capture bytes are kept as a data URL in PostgreSQL `farm_captures`, and known detections are linked by `capture_id` in `crop_scans`. `src/app/api/captures/route.ts` also accepts explicit image/video media and retrieves it by capture ID. The manual photo-capture path now submits its visible validated detections and inserts capture plus linked scans transactionally; offline retries retain the detection payload. This source change passed TypeScript checking, but its write path has not been exercised against a test account/database.

The database schema is PostgreSQL through `pg` and Drizzle (`src/db/index.ts`, `src/db/schema.ts`). The principal tables include `farm_captures`, `crop_scans`, `crop_prediction_snapshots`, and `drone_telemetry`. No on-disk image directory is defined by these routes; images are stored as base64 data URLs in the database.

GPS is submitted by the Pi/device agent to `/api/device`, validated and stored in `drone_telemetry`; accepted device detections are also inserted into `crop_scans` with latitude/longitude (`src/app/api/device/route.ts`). The web camera detection route associates only fresh telemetry (maximum age 45 seconds) with scan results; otherwise coordinates are null (`src/app/api/detect/route.ts`). Scan timestamps default to database `now()` and use timezone-aware PostgreSQL timestamps (`src/db/schema.ts`).

## Collection/storage verification status

The live PostgreSQL database was queried read-only before the code change. It contains 159 non-demo scan rows and 79 non-demo media items. All 159 scan rows have timestamps; 102 have both GPS fields. All 79 media items pass base64 and JPEG/WebM signature checks. The live schema has `crop_scans.capture_id`, but none of the 159 non-demo scans reference a capture; all 79 captures have `scans_saved=false` and no client ID. Therefore stored media exists, while image-result association is not demonstrated in existing records. No rows were changed or backfilled. Full details are in `live_database_verification.md`; the new association path still needs a safe staging write test.

## Data fields in source schema

| Data field | Source | Storage location | Verified? |
|---|---|---|---|
| Image/video data URL, type, client ID, created timestamp | Camera/capture API | `farm_captures` | Schema/code only; runtime not verified |
| Crop, status, count, confidence, disease, source, timestamp | Validated model/device result | `crop_scans` | Schema/code only; runtime not verified |
| Capture association | `captureId` | `crop_scans.capture_id` → `farm_captures.id` | Source path implemented; existing pairs remain absent and new write path awaits test |
| Latitude, longitude | Recent Pi telemetry or device payload | `crop_scans`, `drone_telemetry` | Code/schema only; runtime not verified |
| Battery, altitude, speed, detections, updated timestamp | Device payload | `drone_telemetry` | Code/schema only; runtime not verified |
| Forecast risk, crop, issue/target date, sample days, version, generated timestamp | Forecast route | `crop_prediction_snapshots` | Code/schema only; actual rows not verified |

No separate monitoring record ID is displayed in paper evidence; UUID primary keys exist for captures and scans.
