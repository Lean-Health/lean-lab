-- Add assigned_pathologist for Coordinator Tower assignment by name
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS assigned_pathologist TEXT;
