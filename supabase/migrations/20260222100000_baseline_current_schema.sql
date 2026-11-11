-- Baseline: current LeanLab schema as consolidated from lib/supabase-*.sql
-- Tables: cases, specimens, blocks, slides, pathologists, doctors

-- Enums (final set after all historical ADD VALUE migrations)
CREATE TYPE public.case_status AS ENUM (
  'registered',
  'macro_done',
  'processing',
  'diagnosis_pending',
  'reported',
  'archived',
  'billed',
  'finalized',
  'draft',
  'assigned',
  'in_progress',
  'pending_review',
  'pending_lab'
);

CREATE TYPE public.slide_status AS ENUM (
  'cut',
  'scanned',
  'reviewed',
  'pending',
  'ready'
);

CREATE TYPE public.stain_type AS ENUM (
  'HE',
  'IHC',
  'PAS',
  'EVG',
  'Fe',
  'MOLECULAR',
  'SPECIAL_STAIN'
);

-- Cases
CREATE TABLE public.cases (
  id TEXT PRIMARY KEY,
  patient_name TEXT NOT NULL,
  status public.case_status NOT NULL DEFAULT 'registered',
  origin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dob DATE,
  specimen_type TEXT,
  is_urgent BOOLEAN DEFAULT false,
  priority TEXT,
  origin_department TEXT,
  date_received TIMESTAMPTZ,
  assigned_to TEXT,
  assigned_pathologist TEXT,
  request_url TEXT,
  specimen_count INTEGER DEFAULT 1,
  results_ready BOOLEAN DEFAULT false,
  micro_description TEXT,
  diagnosis_text TEXT,
  clinical_info TEXT,
  macroscopic_description TEXT,
  immuno_text TEXT,
  molecular_text TEXT
);

-- Specimens
CREATE TABLE public.specimens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id TEXT NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  qr_code_string TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Blocks (specimen_id nullable; optional direct case_id from simplified acceptance)
CREATE TABLE public.blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  specimen_id UUID REFERENCES public.specimens(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES public.cases(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  macro_description TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Slides
CREATE TABLE public.slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID NOT NULL REFERENCES public.blocks(id) ON DELETE CASCADE,
  stain_type public.stain_type NOT NULL,
  qr_code_string TEXT,
  digital_image_url TEXT,
  status public.slide_status NOT NULL DEFAULT 'cut',
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pathologists
CREATE TABLE public.pathologists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Doctors
CREATE TABLE public.doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL
);

-- Indexes
CREATE INDEX idx_specimens_case_id ON public.specimens(case_id);
CREATE INDEX idx_blocks_specimen_id ON public.blocks(specimen_id);
CREATE INDEX idx_slides_block_id ON public.slides(block_id);
CREATE INDEX idx_cases_status ON public.cases(status);
CREATE INDEX idx_cases_created_at ON public.cases(created_at DESC);

-- RLS
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specimens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pathologists ENABLE ROW LEVEL SECURITY;

-- Policies (as in legacy SQL; public/anon access for current app)
CREATE POLICY "Allow public read on cases"
  ON public.cases FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on cases"
  ON public.cases FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on cases"
  ON public.cases FOR UPDATE
  USING (true);

CREATE POLICY "Allow public read on specimens"
  ON public.specimens FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on specimens"
  ON public.specimens FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public read on blocks"
  ON public.blocks FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on blocks"
  ON public.blocks FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on blocks"
  ON public.blocks FOR UPDATE
  USING (true);

CREATE POLICY "Allow public delete on blocks"
  ON public.blocks FOR DELETE
  USING (true);

CREATE POLICY "Allow public read on slides"
  ON public.slides FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on slides"
  ON public.slides FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on slides"
  ON public.slides FOR UPDATE
  USING (true);

CREATE POLICY "Allow public read on pathologists"
  ON public.pathologists FOR SELECT
  USING (true);
