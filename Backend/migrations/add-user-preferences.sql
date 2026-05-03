-- Add preferences column to users table
-- This allows storing user preferences like theme and language

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{
  "theme": "system",
  "language": "en"
}'::jsonb;

-- Create index for better query performance on preferences
CREATE INDEX IF NOT EXISTS idx_users_preferences ON users USING GIN (preferences);

-- Add comment for documentation
COMMENT ON COLUMN users.preferences IS 'User preferences stored as JSON (theme, language, etc.)';
