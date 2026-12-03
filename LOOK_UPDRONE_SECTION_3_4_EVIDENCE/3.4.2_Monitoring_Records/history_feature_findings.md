# Historical monitoring records

The authenticated farm API returns the latest year of scans (up to 20,000), up to 50 capture metadata rows, and up to 3,000 forecast snapshots (`src/app/api/farm/route.ts:7-17`). The History view presents scan history and saved media; a scan can be selected and deleted, and capture media can be opened/downloaded/deleted (`src/components/history-view.tsx`). The capture route returns stored bytes by ID.

The database rows were verified through read-only SQL, but the authenticated API and dashboard history were not exercised. Search, filtering, sorting, pagination, and row-opening behavior remain untested. Although the live schema supports `capture_id`, none of the current 159 non-demo scans have one; the captures are also unlinked. GPS is nullable: 102 of 159 non-demo scans have coordinate pairs.

## Manual screenshot instructions

When services and a non-demo account are available, open the dashboard in a browser, sign in, then capture: (1) overview with date and crop summaries; (2) Drone live view with camera source and crop selector; (3) a genuine saved result with its photo, classification, confidence and timestamp; (4) History & predictions with Scan history and Saved captures tabs; (5) map only when the displayed coordinate source is confirmed live telemetry; (6) prediction chart and its trend-estimate disclaimer. Save original browser screenshots as PNG under this folder's `screenshots/`, recording date and whether data is demo or real. Do not add sample data for screenshots without authorization.
