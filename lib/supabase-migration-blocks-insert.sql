-- Allow insert/update on blocks and cases for Macro Workspace
-- Run in Supabase SQL Editor (may need to DROP existing policies first if re-running)

DROP POLICY IF EXISTS "Allow public insert on blocks" ON blocks;
DROP POLICY IF EXISTS "Allow public update on blocks" ON blocks;
DROP POLICY IF EXISTS "Allow public update on cases" ON cases;

CREATE POLICY "Allow public insert on blocks"
  ON blocks FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on blocks"
  ON blocks FOR UPDATE
  USING (true);

CREATE POLICY "Allow public update on cases"
  ON cases FOR UPDATE
  USING (true);
