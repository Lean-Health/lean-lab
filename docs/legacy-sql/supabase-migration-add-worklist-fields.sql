-- Optional: Add worklist fields to cases table
-- Run in Supabase SQL Editor if your cases table doesn't have these columns yet

ALTER TABLE cases ADD COLUMN IF NOT EXISTS priority TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS origin_department TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS date_received TIMESTAMPTZ;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS assigned_to TEXT;

-- Backfill from existing columns if needed
UPDATE cases SET origin_department = origin WHERE origin_department IS NULL AND origin IS NOT NULL;
UPDATE cases SET date_received = created_at WHERE date_received IS NULL;
