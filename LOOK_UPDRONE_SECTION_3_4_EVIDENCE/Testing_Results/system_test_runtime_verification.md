# Runtime verification addendum for Section 3.4

**Execution:** 30 November 2026 against `http://192.168.254.116:3000`  
**Method:** Existing read-only system testing utility. No credentials were supplied and no data-changing requests were made.  
**Report artifacts:** `artifacts/system-testing/LookUpDrone_System_Test_Report.{json,csv,xlsx}` and `LookUpDrone_Test_Summary.pdf`; sanitized request observations are in `artifacts/system-testing/LookUpDrone_Test_Evidence/`.

## Results

The run recorded **17 test cases: 8 PASS, 1 FAIL, and 8 NOT TESTED**. The utility's 47.06% pass percentage is PASS divided by all test records, including NOT TESTED cases; it is not a model accuracy metric or a claim that the system passed overall.

| Test IDs | Result | Observed condition | Interpretation for Section 3.4 |
|---|---|---|---|
| API-001 | PASS | `GET /api/health` returned HTTP 200; component statuses reported database connected, model connected, camera unavailable, and drone connected. | Application health endpoint responded. Component health does not prove inference or physical device operation. |
| API-002–004, CAM-001 | PASS | Unauthenticated requests to detection, capture-save, device telemetry, and camera-stream routes returned HTTP 401. | These requests verified authentication boundaries only. No detection, capture save, telemetry write, or camera stream was exercised. |
| DB-001 | PASS | Health response reported database connected. | Connectivity observation only; no insertion, capture association, or history API query was performed. Existing-record evidence remains the read-only SQL verification in `../3.4.1_Data_Collection_Storage/live_database_verification.md`. |
| UI-001 | PASS | Unauthenticated `GET /` returned HTTP 200. | Confirms the entry-page response only. No login, authenticated dashboard data, History interaction, filter behavior, or screenshot was tested. |
| REL-001 | PASS | Four consecutive read-only health requests returned HTTP 200. | Bounded endpoint availability check; not a stress or interruption-recovery test. |
| CAM-002 | FAIL | Application health reported camera unavailable. | Camera service availability condition failed at test time. No stream/frame/capture/reconnect operation was attempted. |
| ML-001, ML-002 | NOT TESTED | Health reported model connected, but no held-out reference-labeled images were supplied and no inference was sent. | No crop-specific predictions or evaluation metrics are available. |
| GPS-001, GPS-002 | NOT TESTED | Health reported drone telemetry connected, but no live GPS receiver reading was independently checked. | Reported telemetry does not establish physical GPS acquisition or coordinate accuracy. |
| IMG-001, DB-002, UI-002, CAM-003 | NOT TESTED | No labeled image upload, database write, authenticated browser session, or camera hardware operation was run. | These require safe test data/account, authenticated browser access, and/or physical camera hardware. |

The four repeated health responses took 94.58–160.41 ms (mean 113.89 ms). This measurement applies only to those health requests. Image preprocessing, model inference, database insertion, history retrieval, and authenticated dashboard loading were not timed.

No authentic screenshots were captured. These results update earlier statements that the dashboard endpoint was not tested, but do not establish farmer-facing usability, search/filter behavior, inference results, GPS accuracy, or forecast display. The home-page HTTP response is the only dashboard UI condition passed.
