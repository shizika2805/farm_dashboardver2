-- Additive migration for farm setup. Back up and confirm the target database first.
-- Existing accounts retain dashboard access. New registrations start incomplete.
BEGIN;
ALTER TABLE farm_users ADD COLUMN IF NOT EXISTS setup_complete boolean NOT NULL DEFAULT true;
ALTER TABLE farm_users ADD COLUMN IF NOT EXISTS farm_location text;
ALTER TABLE farm_users ADD COLUMN IF NOT EXISTS farm_boundary jsonb;
ALTER TABLE farm_users ADD COLUMN IF NOT EXISTS farm_crops jsonb;
COMMIT;
