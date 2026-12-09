-- Back up and confirm the target database before applying. Run 2026-multiple-farms.sql first.
BEGIN;
ALTER TABLE crop_scans ADD COLUMN IF NOT EXISTS altitude doublePrecision;
COMMIT;
