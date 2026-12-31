-- Additive migration only. No customer records are altered or removed.
-- Run against the intended database after taking a backup.
BEGIN;
ALTER TABLE employers ADD COLUMN IF NOT EXISTS added_by_user_id integer REFERENCES users(id) ON DELETE SET NULL;
COMMIT;
