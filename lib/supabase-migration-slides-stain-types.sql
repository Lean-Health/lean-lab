-- Add EVG and Fe to stain_type enum for slide requests
-- Run in Supabase SQL Editor (skip if values already exist)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'EVG' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'stain_type')) THEN
    ALTER TYPE stain_type ADD VALUE 'EVG';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'Fe' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'stain_type')) THEN
    ALTER TYPE stain_type ADD VALUE 'Fe';
  END IF;
END
$$;
