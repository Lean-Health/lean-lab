-- Lean Lab - Supabase RLS Policies
-- Run this in Supabase SQL Editor to allow read access to your tables.
-- PGRST116 "0 rows" usually means RLS is blocking the anon key.

-- Enable RLS on tables (if not already)
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE specimens ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE slides ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any (avoid "policy already exists" errors)
DROP POLICY IF EXISTS "Allow public read on cases" ON cases;
DROP POLICY IF EXISTS "Allow public read on specimens" ON specimens;
DROP POLICY IF EXISTS "Allow public read on blocks" ON blocks;
DROP POLICY IF EXISTS "Allow public read on slides" ON slides;

-- Allow anonymous read access (for development / anon key)
-- Replace with proper auth policies for production.
CREATE POLICY "Allow public read on cases"
  ON cases FOR SELECT
  USING (true);

CREATE POLICY "Allow public read on specimens"
  ON specimens FOR SELECT
  USING (true);

CREATE POLICY "Allow public read on blocks"
  ON blocks FOR SELECT
  USING (true);

CREATE POLICY "Allow public read on slides"
  ON slides FOR SELECT
  USING (true);
