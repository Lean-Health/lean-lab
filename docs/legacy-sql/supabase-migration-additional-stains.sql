-- Add Molecular and Special Stain to stain_type enum for pathologist slide requests
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'MOLECULAR' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'stain_type')) THEN
    ALTER TYPE stain_type ADD VALUE 'MOLECULAR';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'SPECIAL_STAIN' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'stain_type')) THEN
    ALTER TYPE stain_type ADD VALUE 'SPECIAL_STAIN';
  END IF;
END
$$;
