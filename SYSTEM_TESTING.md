# Look UpDrone system testing utility

The utility probes the existing application with bounded, read only HTTP requests. It does not create test accounts, write to PostgreSQL, save media, send telemetry, modify model weights, disconnect devices, or fabricate image labels, predictions, GPS readings, or screenshots.

## Run locally

```sh
npm run test:system
```

By default it checks `http://127.0.0.1:3000`. To target another running deployment:

```sh
LOOKUPDRONE_BASE_URL=https://your-test-host.example npm run test:system
```

Use a dedicated staging environment when testing authenticated functions. Current checks only request safe health, page, and unauthenticated protected-route responses. The health endpoint is the application's existing `/api/health`; it also reports component connectivity. Health connectivity alone does not prove inference, camera frame reception, or real GPS operation.

Reports are written under `artifacts/system-testing/`:

- `LookUpDrone_System_Test_Report.xlsx` (Overall Summary, Detailed Test Cases, ML Evaluation, Performance, Hardware)
- `LookUpDrone_System_Test_Report.csv`
- `LookUpDrone_System_Test_Report.json`
- `LookUpDrone_Test_Summary.pdf`
- `LookUpDrone_Test_Evidence/` (sanitized request observations; response bodies and secrets are not saved)

## Restricted report page

Set a strong `SYSTEM_TESTING_TOKEN` in the server environment, restart the app, then open `/system-testing`. Enter the same token to run the read only checks, view the latest results, or download the reports. The API compares tokens without a timing-sensitive string comparison. Do not put the token in a URL or commit it. Without the server setting, report API access returns HTTP 401.

The page supports running all checks or a selected module, viewing/downloads for the latest run, and a compact local run history. The CLI can run one module with `SYSTEM_TEST_MODULE=api npm run test:system`; allowed values are `image`, `ml`, `camera`, `api`, `database`, `gps`, `dashboard`, `performance`, and `reliability` (or `all`). The evidence directory currently contains sanitized API observations only; authenticated browser automation and screenshot capture are not implemented.

## Status interpretation and limits

The runner uses only `PASS`, `FAIL`, and `NOT TESTED`. A missing app endpoint when requested is a failed availability check. A device/service that is not configured or cannot be observed is not treated as passing. The test records explain these limits. DB insertion and capture association require a designated disposable test database/account and remain untested; the runner deliberately avoids writes to prevent touching farmer records.

No attributed held-out dataset was provided, so crop-specific accuracy, precision, recall, F1, and confusion matrices are not generated. Camera streaming/capture/recovery requires the Raspberry Pi camera. GPS readings require the physical receiver. Authenticated dashboard behavior requires a test login and a compatible browser session. These tests remain `NOT TESTED` until supplied and run under controlled conditions.

Test case durations measure the actual HTTP request or are zero for observations derived from the health response; they are not model or database benchmark results. Performance thresholds are intentionally not asserted.
