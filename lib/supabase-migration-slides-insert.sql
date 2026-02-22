-- Allow insert on slides for Macro Workspace (Request Slide)
-- Run in Supabase SQL Editor

DROP POLICY IF EXISTS "Allow public insert on slides" ON slides;

CREATE POLICY "Allow public insert on slides"
  ON slides FOR INSERT
  WITH CHECK (true);
