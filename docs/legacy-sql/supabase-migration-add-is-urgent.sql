-- Add is_urgent flag to cases for Acceptance workflow
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS is_urgent BOOLEAN DEFAULT false;
