-- Add 'billed' status for Billing Dashboard
-- Run in Supabase SQL Editor (may error if 'billed' already exists)

ALTER TYPE case_status ADD VALUE 'billed';
