-- Fix education column size constraint
-- Change from VARCHAR(50) to TEXT to accommodate structured education levels
ALTER TABLE persons 
ALTER COLUMN education TYPE TEXT;
