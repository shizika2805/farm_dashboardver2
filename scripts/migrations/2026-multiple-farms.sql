-- Back up and confirm the target database before applying. Run 2026-setup.sql first.
BEGIN;
CREATE TABLE IF NOT EXISTS farms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES farm_users(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text,
  boundary jsonb,
  crops jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS farms_user_idx ON farms(user_id);
-- One stable primary farm per existing account, preserving all existing records.
INSERT INTO farms(id,user_id,name,location,boundary,crops)
SELECT id,id,farm_name,farm_location,farm_boundary,farm_crops FROM farm_users
ON CONFLICT(id) DO NOTHING;
ALTER TABLE farm_settings ADD COLUMN IF NOT EXISTS selected_farm_id uuid REFERENCES farms(id) ON DELETE SET NULL;
UPDATE farm_settings SET selected_farm_id=user_id WHERE selected_farm_id IS NULL;
ALTER TABLE farm_captures ADD COLUMN IF NOT EXISTS farm_id uuid REFERENCES farms(id) ON DELETE CASCADE;
UPDATE farm_captures SET farm_id=user_id WHERE farm_id IS NULL;
ALTER TABLE farm_captures ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE crop_scans ADD COLUMN IF NOT EXISTS farm_id uuid REFERENCES farms(id) ON DELETE CASCADE;
UPDATE crop_scans SET farm_id=user_id WHERE farm_id IS NULL;
ALTER TABLE crop_scans ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE crop_prediction_snapshots ADD COLUMN IF NOT EXISTS farm_id uuid REFERENCES farms(id) ON DELETE CASCADE;
UPDATE crop_prediction_snapshots SET farm_id=user_id WHERE farm_id IS NULL;
ALTER TABLE crop_prediction_snapshots ALTER COLUMN farm_id SET NOT NULL;
DROP INDEX IF EXISTS crop_prediction_identity_idx;
CREATE UNIQUE INDEX IF NOT EXISTS crop_prediction_farm_identity_idx ON crop_prediction_snapshots(farm_id,crop,issue_date,target_date);
CREATE INDEX IF NOT EXISTS crop_scans_farm_time_idx ON crop_scans(farm_id,captured_at);
CREATE INDEX IF NOT EXISTS farm_captures_farm_time_idx ON farm_captures(farm_id,created_at);
COMMIT;
