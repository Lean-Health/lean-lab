-- Simplified acceptance: cases + blocks only (no specimens)
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS specimen_type TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS specimen_count INTEGER DEFAULT 1;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS dob DATE;

-- Add case_id to blocks for direct case-block link
ALTER TABLE blocks ADD COLUMN IF NOT EXISTS case_id TEXT REFERENCES cases(id) ON DELETE CASCADE;

-- Allow blocks without specimen (when using case_id directly)
ALTER TABLE blocks ALTER COLUMN specimen_id DROP NOT NULL;
