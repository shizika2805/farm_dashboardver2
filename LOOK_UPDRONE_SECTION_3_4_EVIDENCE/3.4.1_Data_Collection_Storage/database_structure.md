# Database structure (source-derived)

The application configures Drizzle over PostgreSQL (`src/db/index.ts:1-22`). The following is based on Drizzle schema declarations, not a live database introspection. The read-only connection attempt failed.

| Table | Key fields relevant to Section 3.4 | Purpose inferred from code/schema |
|---|---|---|
| `farm_captures` | `id`, `user_id`, `type`, `data_url`, `client_id`, `scans_saved`, `is_demo`, `created_at` | Image/video bytes and capture metadata |
| `crop_scans` | `id`, `user_id`, `capture_id`, `crop`, `status`, `count`, `confidence`, `disease`, `latitude`, `longitude`, `source`, `captured_at` | Monitoring classifications and association to capture |
| `crop_prediction_snapshots` | `id`, `user_id`, `crop`, `issue_date`, `target_date`, `risk`, `sample_days`, `model_version`, `generated_at` | Persisted daily forecast snapshots |
| `drone_telemetry` | `user_id`, `battery`, `latitude`, `longitude`, `altitude`, `speed`, `detections`, `updated_at` | Latest device telemetry, one row per user |
| `dataset_images` | crop/status/split/file name/MIME/data/boxes/source/created time | Image data for training or dataset workflows |

Constraints include foreign keys and indexes; `crop_scans.capture_id` uses `ON DELETE SET NULL`, while user-owned rows cascade with user deletion. Captures store data URLs, rather than external image paths. The live PostgreSQL database is `farm_dashboard_db` (schema `public`). Read-only inspection confirmed required tables and the `crop_scans.capture_id` column. It contains 156,774 scan rows (156,615 demo-account rows and 159 non-demo rows), 79 non-demo media records (61 captures and 18 recordings), zero prediction snapshots, and 146 telemetry rows (one non-demo row with coordinates). The non-demo scans have 159/159 timestamps, 102/159 coordinate pairs, and zero linked capture IDs. The dated backup’s missing `capture_id` was a stale-schema difference. User identifiers and exact coordinates were not disclosed. Non-demo status and source=`camera` do not prove ground truth or real-farm origin.
