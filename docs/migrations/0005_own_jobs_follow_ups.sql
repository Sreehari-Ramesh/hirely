-- Additive migration only. No customer records are altered or removed.
-- Run against the intended database after taking a backup.
BEGIN;
ALTER TABLE jobs ALTER COLUMN employer_id DROP NOT NULL;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS owner_user_id integer REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS jobs_owner_idx ON jobs (owner_user_id);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS follow_up_at timestamptz;
COMMIT;
