-- Add 'pending' to slide_status enum for newly requested slides
-- Run in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'pending' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'slide_status')) THEN
    ALTER TYPE slide_status ADD VALUE 'pending';
  END IF;
END
$$;
