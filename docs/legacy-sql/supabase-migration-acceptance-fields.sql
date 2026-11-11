-- Add acceptance form fields to cases table
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS specimen_type TEXT;
