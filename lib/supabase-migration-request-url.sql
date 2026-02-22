-- Add request_url to cases for PDF request link
-- Run in Supabase SQL Editor if the column doesn't exist

ALTER TABLE cases ADD COLUMN IF NOT EXISTS request_url TEXT;
