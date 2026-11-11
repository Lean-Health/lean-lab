-- Allow insert on cases for Seed utility and Acceptance
-- Run in Supabase SQL Editor

DROP POLICY IF EXISTS "Allow public insert on cases" ON cases;
CREATE POLICY "Allow public insert on cases"
  ON cases FOR INSERT
  WITH CHECK (true);

-- Allow insert on specimens if not already present
DROP POLICY IF EXISTS "Allow public insert on specimens" ON specimens;
CREATE POLICY "Allow public insert on specimens"
  ON specimens FOR INSERT
  WITH CHECK (true);
