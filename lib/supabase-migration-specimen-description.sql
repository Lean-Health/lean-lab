-- Add description to specimens
ALTER TABLE specimens ADD COLUMN IF NOT EXISTS description TEXT;
