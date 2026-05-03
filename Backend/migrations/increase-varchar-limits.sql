-- Increase VARCHAR column limits from 50 to 100
-- This migration addresses the "value too long for type character varying(50)" error

-- 1. Update phone column in persons table
ALTER TABLE persons
ALTER COLUMN phone TYPE VARCHAR(100);

-- 2. Update phone column in pending_signups table if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_name = 'pending_signups'
  ) THEN
    ALTER TABLE pending_signups
    ALTER COLUMN phone TYPE VARCHAR(100);
    
    COMMENT ON COLUMN pending_signups.phone IS 'Phone number (increased to VARCHAR(100) for longer international formats)';
  END IF;
END $$;

-- Index comments for documentation
COMMENT ON COLUMN persons.phone IS 'Phone number (increased to VARCHAR(100) for longer international formats)';
