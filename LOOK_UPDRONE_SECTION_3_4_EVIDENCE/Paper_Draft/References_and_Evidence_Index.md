# Evidence index and claim verification

| Claim in draft | Supporting evidence | Verification status |
|---|---|---|
| Dashboard home and health routes responded at test time | `Testing_Results/system_test_runtime_verification.md`; generated JSON/CSV under `artifacts/system-testing/` | Home and health GET returned HTTP 200 on 2026-11-30; authenticated UI/data behavior remains untested |
| Camera service available | `Testing_Results/system_test_runtime_verification.md`; `/api/health` component `camera` | FAIL at runtime: camera reported unavailable; no stream/frame operation was performed |
| API routes reject unauthenticated requests | `Testing_Results/system_test_runtime_verification.md`; sanitized response observations in `artifacts/system-testing/LookUpDrone_Test_Evidence/` | Four protected-route requests returned HTTP 401; this verifies the tested access boundary only |
| Browser camera requests ideal 1280×720 and processes 640px JPEG | `src/components/camera.tsx:10,112-149,203-219` | Implemented in source; runtime untested |
| Image flows through API to configured model service | `src/app/api/detect/route.ts`; `src/lib/model.ts` | Implemented in source; connectivity untested |
| Captures and scans can be associated | `src/db/schema.ts:27-57`; `src/app/api/captures/route.ts`; `src/components/camera.tsx`; live read-only DB query | Manual photo path now writes capture and validated linked detections transactionally; TypeScript check passed. Existing records still have 0/159 links, and the new write path awaits a safe staging test. |
| Device GPS can be stored and associated conditionally | `src/app/api/device/route.ts`; `src/app/api/detect/route.ts` | Implemented in source; real GPS unverified |
| History and captures are returned for dashboard | `src/app/api/farm/route.ts`; `src/components/history-view.tsx` | Implemented in source; retrieval untested |
| Prediction is manually computed observation-weighted linear trend, at least 7 of last 14 observed days, 7 future dates | `src/lib/analytics.ts:41-80` | Source verified; numeric run untested |
| Forecast snapshots can be persisted | `src/app/api/predictions/route.ts`; `src/db/schema.ts` | Implemented in source; DB writes intentionally not tested |
| Forecast is validated/accurate in this project | No runtime evidence available | Not established; do not claim |
| Farmer usability or real-farm deployment | No evaluation/deployment evidence available | Not established; do not claim |

## Feature status

| Feature | Status | Basis |
|---|---|---|
| Camera image acquisition | IMPLEMENTED BUT NOT YET TESTED | Browser and Pi stream source paths |
| Image transmission/model response | IMPLEMENTED BUT NOT YET TESTED | API/model adapter source |
| Disease/crop health classification | IMPLEMENTED BUT NOT YET TESTED | YOLO and TFLite service paths; configured service unknown |
| GPS monitoring | PARTIALLY IMPLEMENTED | 102/159 non-demo scans have coordinate pairs; live acquisition and coordinate accuracy unverified |
| Existing DB storage/retrieval | IMPLEMENTED AND TESTED | Read-only query returned 159 non-demo scans and 79 media rows; application write path remains untested |
| Historical database records | IMPLEMENTED AND TESTED | Direct read-only query confirms records exist; UI retrieval not tested |
| Scan-to-image association | PARTIALLY IMPLEMENTED | Schema and route support link; current data has 0/159 linked scans |
| Dashboard presentation | PARTIALLY TESTED | Home route returned HTTP 200; authenticated page content, History data, search/filter, and farmer usability remain untested; no screenshot |
| Linear trend estimate | IMPLEMENTED BUT NOT YET TESTED | Weighted calculation has a unit test; real-data output is unavailable because history is insufficient |
| Camera Module 3 NoIR specifically | NOT YET VERIFIED | No physical-device evidence |
| Live record counts and examples | IMPLEMENTED AND TESTED | Read-only live database query; redacted sample and aggregates documented |
| Farm deployment / farmer usability | NOT YET VERIFIED | No deployment or user-study evidence |

Latest safe system-test run: 8 PASS, 1 FAIL, 8 NOT TESTED. The single failure was camera service availability. See `../Testing_Results/system_test_runtime_verification.md`; do not describe this as an overall system pass.
