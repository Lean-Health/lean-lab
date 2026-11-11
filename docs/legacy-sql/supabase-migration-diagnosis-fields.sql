-- Add diagnosis report fields to cases table
-- Run in Supabase SQL Editor

ALTER TABLE cases ADD COLUMN IF NOT EXISTS micro_description TEXT;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS diagnosis_text TEXT;

-- Add 'finalized' to case_status enum (run once)
ALTER TYPE case_status ADD VALUE 'finalized';
