# Look UpDrone Section 3.4 evidence

Prepared from read-only source inspection and runtime checks on 30 November 2026. No source files, database records, application services, camera services, or models were changed during evidence collection. The live PostgreSQL database was queried read-only. It contains 159 non-demo scan records, 79 non-demo media items, no saved predictions, and zero scan-to-capture links. An initial inspection found no running services; a later read-only HTTP run reached the dashboard at `192.168.254.116:3000`. No source or database rows were changed.

## Findings at a glance

- The dashboard is a Next.js application with PostgreSQL/Drizzle schema definitions, browser/device camera paths, separate model-service options, and saved scan/capture/prediction records. Source code alone does not prove that hardware or runtime services are connected.
- `src/lib/analytics.ts` contains a manually calculated observation-weighted least-squares straight-line trend over daily affected-observation percentages. It is not `sklearn.linear_model.LinearRegression`.
- The prediction is a seven-day estimate extrapolated from a minimum of seven observed days in the previous fourteen calendar days, clipped to 0–100 and rounded to one decimal. It is a trend indicator, not a validated disease forecast.
- Live counts and media format signatures were verified read-only. No eligible forecast output was available: recent history had only 2 observed days for ampalaya and 1 each for sili and kamatis. No prediction snapshots exist.

The latest dashboard runtime check recorded 8 PASS, 1 FAIL, and 8 NOT TESTED. The camera service reported unavailable; the home page returned HTTP 200, but authenticated dashboard and history behavior was not tested. No screenshots were captured. See `Testing_Results/system_test_runtime_verification.md`, `3.4.1_Data_Collection_Storage/live_database_verification.md`, the feature test matrix, and `Paper_Draft/Chapter_3_Section_3.4_Draft.md`. Generated JSON, CSV, XLSX, PDF, and sanitized evidence files are in the project-level `artifacts/system-testing/` directory.
