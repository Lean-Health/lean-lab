-- Add doctors table
-- Run in Supabase SQL Editor
-- Note: cases.assigned_to (TEXT) stores the doctor id string

CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL
);

-- Optional: Insert sample doctors (run once, skip if already populated)
-- INSERT INTO doctors (name) VALUES ('Dr. Esposito'), ('Dr. Ricci');
