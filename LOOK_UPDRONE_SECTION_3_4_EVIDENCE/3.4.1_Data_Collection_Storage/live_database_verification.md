# Live database verification (read-only)

After the user started PostgreSQL, I ran SQL inside a `BEGIN READ ONLY` transaction against the configured local database. The transaction was rolled back; no records were inserted, updated, or deleted. Credentials, account identifiers, and coordinate values were not printed.

## Observed live data

| Check | Actual result |
|---|---|
| Database | `farm_dashboard_db`, `public` schema |
| Required tables | `crop_scans`, `farm_captures`, `crop_prediction_snapshots`, `drone_telemetry` present |
| Current scan schema | `crop_scans.capture_id` column present |
| All scans | 156,774 total; 156,615 associated with demo accounts; 159 non-demo |
| Scan source | 156,600 source=`demo`; 174 source=`camera` (159 non-demo and 15 demo-account) |
| Non-demo scan timestamps | 159/159 present; range 2026-11-26 00:46:51 to 2026-11-27 13:21:01 Asia/Manila |
| Non-demo GPS fields | 102/159 scans have both latitude and longitude |
| Non-demo media | 61 captures and 18 recordings; 79/79 valid base64 and expected JPEG/WebM signatures |
| Non-demo scan-capture links | 0/159 scan rows have `capture_id`; all 79 captures have `scans_saved=false` and no client ID |
| Prediction snapshots | 0 total |
| Telemetry | 146 rows total; one non-demo telemetry row with both coordinate fields |

The database is currently schema-compatible with the source on the `capture_id` column. The earlier backup’s missing column was stale. However, the actual non-demo scan and media rows are not paired: stored captures exist, but the 159 scan rows have no capture link, and captures are not marked as having saved scan results. Thus image storage is evidenced while image-result association is not.

## Recent forecast input availability

For the trailing fourteen calendar days ending 2026-11-30 in Asia/Manila, distinct observed days with known classifications were: ampalaya 2; sili 1; kamatis 1. The trend function requires at least 7 observed days for a crop, so none can generate an estimate from current non-demo history. The predictions table is empty.

## Limits

These queries verify database contents at inspection time, not accuracy of classifications, whether records came from a real farm, GPS location accuracy, or whether the dashboard/API can currently retrieve and render the data. The app server was not running. The media signature checks do not perform full image/video decoding or compare each frame to a scan classification.
