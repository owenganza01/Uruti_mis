-- Add pin and archive columns to conversations table
ALTER TABLE IF EXISTS conversations
ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_conversations_is_pinned ON conversations(is_pinned);
CREATE INDEX IF NOT EXISTS idx_conversations_is_archived ON conversations(is_archived);

COMMENT ON COLUMN conversations.is_pinned IS 'Whether this conversation is pinned by the user';
COMMENT ON COLUMN conversations.is_archived IS 'Whether this conversation is archived by the user';
