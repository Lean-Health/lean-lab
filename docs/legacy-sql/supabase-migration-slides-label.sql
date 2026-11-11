-- Add label column to slides for naming convention: {block.label}-{stain}
-- Run in Supabase SQL Editor

ALTER TABLE slides ADD COLUMN IF NOT EXISTS label TEXT;
