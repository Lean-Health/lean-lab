-- Add all diagnosis report fields to cases table
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS clinical_info TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS macroscopic_description TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS immuno_text TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS molecular_text TEXT;

-- Add 'draft' to case_status enum (run once; may fail if already added)
ALTER TYPE case_status ADD VALUE 'draft';
