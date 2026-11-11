-- Create pathologists table for Coordinator Tower
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS pathologists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Allow read access
DROP POLICY IF EXISTS "Allow public read on pathologists" ON pathologists;
CREATE POLICY "Allow public read on pathologists"
  ON pathologists FOR SELECT
  USING (true);

-- Optional: Insert sample pathologists (run once)
-- INSERT INTO pathologists (name, is_active) VALUES
--   ('Dr. Elena Bianchi', true),
--   ('Dr. Marco Verdi', true),
--   ('Dr. Sarah Connor', true);
