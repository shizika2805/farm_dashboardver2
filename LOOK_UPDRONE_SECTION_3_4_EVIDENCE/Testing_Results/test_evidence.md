# Test evidence and safe follow-up

After PostgreSQL was started, read-only queries ran inside `BEGIN READ ONLY` transactions and ended with `ROLLBACK`. No rows were changed. No account IDs, usernames, passwords, tokens, or coordinate values were printed.

## Checks actually executed

- Confirmed the live database name and required table presence; confirmed `crop_scans.capture_id` exists.
- Counted demo/non-demo scans, capture and recording rows, prediction snapshots, telemetry, timestamps, and coordinate-pair presence.
- Verified zero capture links across 159 non-demo scans and `scans_saved=false`/no client ID for all 79 non-demo captures.
- Checked each media payload in memory: strict canonical base64 validation and expected JPEG/WebM leading signature passed for 79/79 items. Image/video content was not saved or displayed.
- Counted trailing 14-day observed days and grouped daily classifications. The current data fail the seven-observed-day minimum for each crop.

These are database evidence checks, not tests of API write behavior, camera capture, model inference, GPS acquisition accuracy, or dashboard rendering. No service was started or stopped by me. The dashboard and model/camera ports had no listener when checked.

## Still awaiting verification

No authenticated dashboard was opened; no screenshot was captured; no API mutation or model request was sent. Any action creating a scan/capture or writing forecast snapshots needs separate authorization.

## Sanitized query output

```text
Database: farm_dashboard_db / public
Tables present: scans=true, captures=true, predictions=true, telemetry=true
crop_scans.capture_id: present
scans: total=156774, demo-account=156615, non-demo-account=159, with_gps=156702
scan sources: demo=156600, camera=174
non-demo scan/capture links: camera scans=159, linked=0, dangling=0
non-demo timestamps: 159/159; GPS pairs: 102/159
captures: capture=61, recording=18; scans_saved=false for all; client ID absent for all
media: 79 rows, strict canonical base64=79, expected format signatures=79
prediction snapshots: total=0, non-demo=0
telemetry: total=146, non-demo=1, non-demo with GPS=1
recent observed days (last 14 days): ampalaya=2, chili=1, tomato=1
```

The exact latitudes, longitudes, user IDs, capture IDs, and credentials were excluded. The SQL ran in a read-only transaction and rolled back.

## Later runtime availability check

On 30 November 2026, the existing system test utility made only read-only HTTP requests to `http://192.168.254.116:3000`. The home page and health endpoint returned HTTP 200; four unauthenticated protected API requests returned HTTP 401; four repeated health requests also returned HTTP 200. The health response reported database/model/drone connected and camera unavailable. These checks did not use a farmer session, invoke model inference, write to the database, read physical GPS hardware, or capture screenshots. The run totaled 8 PASS, 1 FAIL, and 8 NOT TESTED; details are in `system_test_runtime_verification.md` and the generated `artifacts/system-testing/` reports.
