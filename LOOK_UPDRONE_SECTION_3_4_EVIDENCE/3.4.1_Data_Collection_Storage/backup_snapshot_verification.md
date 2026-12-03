# Existing backup snapshot check

This read-only check used the latest project backup `backups/database/lookupdrone-20261130T024629Z.dump` (2026-11-30 02:46:29 UTC). At the time of this first backup-only check, PostgreSQL had not yet been started (`pg_isready`: no response). The live database was later made available and inspected; see the reconciliation section below. The backup was inspected with `pg_restore`; no database was restored and no project database was modified.

| Check | Backup observation | Limit |
|---|---|---|
| Scans | 156,774 total; 156,600 source=`demo`, 15 demo-account camera, 159 non-demo-account camera | Dump snapshot only; demo data is explicitly illustrative |
| Non-demo scans | 159 over 2026-11-26 to 2026-11-27, across three accounts; 102 have coordinate pairs | Account/source metadata do not verify farm location or classification truth |
| Captures/media | 61 non-demo captures and 18 non-demo recordings | Association unavailable in this dump schema |
| Media bytes | 61 JPEG and 18 WebM signatures passed base64/signature check | Not full image/video decoding or visual result match |
| Prediction snapshots | 0 | Does not rule out an unsaved live chart estimate |
| Telemetry | 146 rows total; one non-demo row with coordinate pair | Only a point-in-time backup value |
| Scan schema | Columns include ID/user/crop/status/count/confidence/disease/lat/lon/source/time; no `capture_id` | Current `src/db/schema.ts` includes `capture_id`; verify live migration/schema compatibility |

## Reconciliation with live database

The live database is now available. Its current schema includes `crop_scans.capture_id`; the missing column noted above is limited to the dated backup. Live table counts matched the backup counts. See [`live_database_verification.md`](live_database_verification.md) for current results.

## Prediction input sufficiency in this snapshot

Using the project’s trailing fourteen calendar-day window ending 2026-11-30 and the non-demo rows, the observed daily sample counts were: ampalaya two days (Nov 26 and 27), sili one day (Nov 26), and kamatis one day (Nov 26). The implementation requires seven observed days per crop. Therefore, no crop in this backup met the minimum, and an actual numerical forecast could not be demonstrated from these records. The saved prediction snapshot table was empty in the dump. No output was fabricated.

For ampalaya, the available daily affected-observation percentages were 100% at day index 9 (21 known observations, 21 affected) and 77% at index 10 (120 known observations, 92 affected). These two points do not meet the model’s seven-day minimum and cannot support a prediction. Sili and kamatis each had only one observed day. These are source values from the dated backup, not a field-validated outcome.
