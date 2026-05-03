-- Add columns for password reset functionality
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS reset_password_token VARCHAR(255),
ADD COLUMN IF NOT EXISTS reset_password_expires TIMESTAMP WITH TIME ZONE;

-- Index for faster token lookups
CREATE INDEX IF NOT EXISTS idx_users_reset_token ON users(reset_password_token);

-- Comment for tracking
COMMENT ON COLUMN users.reset_password_token IS 'Hashed token for password reset (expires after 1 hour)';
COMMENT ON COLUMN users.reset_password_expires IS 'Expiration timestamp for reset token';
