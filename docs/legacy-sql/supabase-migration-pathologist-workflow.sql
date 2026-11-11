-- Pathologist workflow: results_ready and status values
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS results_ready BOOLEAN DEFAULT false;

-- Add new status values to case_status enum (run once; may error if already added)
ALTER TYPE case_status ADD VALUE 'assigned';
ALTER TYPE case_status ADD VALUE 'in_progress';
ALTER TYPE case_status ADD VALUE 'pending_review';
ALTER TYPE case_status ADD VALUE 'pending_lab';
