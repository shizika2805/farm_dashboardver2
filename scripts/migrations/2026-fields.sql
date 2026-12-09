-- Back up and confirm the target database before applying. Run 2026-multiple-farms.sql first.
BEGIN;
CREATE TABLE IF NOT EXISTS fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id uuid NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  name text NOT NULL,
  crop_type text,
  boundary jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fields_farm_idx ON fields(farm_id);
COMMIT;
