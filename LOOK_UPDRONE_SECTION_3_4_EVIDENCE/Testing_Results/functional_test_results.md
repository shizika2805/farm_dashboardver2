# Functional and evidence checks

A read-only live-database inspection was executed after PostgreSQL became available. No application write requests, camera captures, model calls, or dashboard interactions were run. The SQL checks used a read-only transaction and were rolled back.

| Test ID | Feature | Input/Condition | Expected Result | Actual Result | Trials | Acceptance Criteria | Status | Evidence |
|---|---|---|---|---|---:|---|---|---|
| T01 | Existing media payload format | 79 non-demo capture/recording rows | Base64 parses and JPEG/WebM leading signatures match type | 79/79 base64 valid and signatures valid | 1 batch | All payloads pass structural check | PASS | `live_database_verification.md` |
| T02 | Application camera capture | Browser/Pi camera session | Live image available and user capture saved | Not executed; no camera service session | 0 | Genuine capture retrievable | NOT YET TESTED | `src/components/camera.tsx`; no screenshot |
| T03 | Image transmission and model response | Frame sent through `/api/detect` to configured model | Valid model result returned | Not executed | 0 | API result matches returned model output | NOT YET TESTED | API source references only |
| T04 | Scan-to-image association | Existing non-demo scans and saved media | Classified scan links to its evidence capture | 0/159 scans have `capture_id`; 0/79 captures have `scans_saved=true` | 1 read-only query batch | Each saved observation has verifiable pair | FAIL | `live_database_verification.md`; `actual_record_samples.md` |
| T05 | Stored timestamps and GPS fields | Existing non-demo scans | Timestamps present; coordinates present when recorded | 159/159 timestamps; 102/159 coordinate pairs | 1 read-only query batch | Fields are persisted and nullable as designed | PASS* | `live_database_verification.md` |
| T06 | Database record retrieval | Read-only SELECT against live database | Existing non-demo records returned | 159 scans and 79 media rows returned | 1 read-only query batch | Records readable from PostgreSQL | PASS | `live_database_verification.md` |
| T07 | History API/dashboard retrieval | Authenticated browser session | Stored rows appear in History | Not executed; dashboard was not running | 0 | Correct rows and media shown in UI | NOT YET TESTED | UI/API source references only |
| T08 | Search, filters, sorting, pagination | History UI interaction | Controls change displayed rows correctly | Not executed | 0 | Correct responsive result set | NOT YET TESTED | `src/components/scan-table.tsx` |
| T09 | GPS acquisition and map accuracy | Live GPS fix and map | Marker matches verified physical fix | Not executed; stored fields alone do not establish accuracy | 0 | Position matches independent known fix | NOT YET TESTED | GPS/map source; no screenshot |
| T10 | Forecast input availability | Trailing 14-day non-demo scan history | At least 7 observed days per crop | Ampalaya 2 days; chili 1; tomato 1 | 1 read-only query batch | 7 observed days for each tested crop | FAIL | `live_database_verification.md` |
| T11 | Regression calculation output | Call forecast function on eligible inputs | Seven numeric bounded estimates | Not executed; current history below minimum | 0 | Output matches source formula | NOT YET TESTED | `src/lib/analytics.ts`; no eligible input |
| T12 | Prediction snapshot persistence | POST `/api/predictions` | Future snapshots saved and retrievable | Not executed; current DB has 0 snapshots | 0 | Rows persist with correct dates/version | NOT YET TESTED | Route writes DB; intentionally not invoked |
| T13 | Prediction dashboard display | Authenticated History view with forecast | Future values and caveat visible | Not executed; no eligible forecast and dashboard stopped | 0 | Chart presents actual dated output | NOT YET TESTED | UI source; no screenshot |

*PASS applies only to the presence of timestamps and coordinate pairs in stored rows. It does not establish live GPS acquisition, coordinate correctness, or map accuracy. The failed T04 and T10 checks describe the current database state, not necessarily the success rate of every possible future request.

## Runtime check addendum (30 November 2026)

A later read-only system test run reached `http://192.168.254.116:3000`. It adds an HTTP 200 response for the dashboard entry route and health endpoint, plus HTTP 401 responses for unauthenticated protected routes. This does **not** change T07's status for authenticated History retrieval: no session was used, no history records were loaded through the dashboard, and no screenshots were captured. The camera health check returned unavailable. The complete 17-case run and limitations are recorded in `system_test_runtime_verification.md`.
