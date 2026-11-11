-- Allow update on slides for Micro Station (Print QR & Cut)
-- Run in Supabase SQL Editor

DROP POLICY IF EXISTS "Allow public update on slides" ON slides;

CREATE POLICY "Allow public update on slides"
  ON slides FOR UPDATE
  USING (true);
