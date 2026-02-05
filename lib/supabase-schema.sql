-- Lean Lab - Supabase Schema (PostgreSQL)
-- Run this in Supabase SQL Editor to create the tables

-- Case status enum
CREATE TYPE case_status AS ENUM (
  'registered',
  'macro_done',
  'processing',
  'diagnosis_pending',
  'reported',
  'archived'
);

-- Slide status enum
CREATE TYPE slide_status AS ENUM ('cut', 'scanned', 'reviewed');

-- Stain type enum
CREATE TYPE stain_type AS ENUM ('HE', 'IHC', 'PAS');

-- Cases: main container
CREATE TABLE cases (
  id TEXT PRIMARY KEY,
  patient_name TEXT NOT NULL,
  status case_status NOT NULL DEFAULT 'registered',
  origin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Specimens (Campioni/Barattoli): linked to case
CREATE TABLE specimens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  qr_code_string TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Blocks (Blocchetti/Cassette): linked to specimen
CREATE TABLE blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  specimen_id UUID NOT NULL REFERENCES specimens(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  macro_description TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Slides (Vetrini): linked to block
CREATE TABLE slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
  stain_type stain_type NOT NULL,
  qr_code_string TEXT,
  digital_image_url TEXT,
  status slide_status NOT NULL DEFAULT 'cut',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_specimens_case_id ON specimens(case_id);
CREATE INDEX idx_blocks_specimen_id ON blocks(specimen_id);
CREATE INDEX idx_slides_block_id ON slides(block_id);
CREATE INDEX idx_cases_status ON cases(status);
CREATE INDEX idx_cases_created_at ON cases(created_at DESC);
