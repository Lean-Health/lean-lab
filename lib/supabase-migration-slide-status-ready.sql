-- Add 'ready' to slide_status for printed/cut slides
-- Run in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ready' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'slide_status')) THEN
    ALTER TYPE slide_status ADD VALUE 'ready';
  END IF;
END
$$;
