-- Allow delete on blocks for Macro Workspace (Delete Block)
-- Run in Supabase SQL Editor

DROP POLICY IF EXISTS "Allow public delete on blocks" ON blocks;

CREATE POLICY "Allow public delete on blocks"
  ON blocks FOR DELETE
  USING (true);
