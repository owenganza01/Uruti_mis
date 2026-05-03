-- Add Messaging Tables
-- Stores direct messages between users

-- Messages Table: Stores all direct messages between users
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Conversations Table: Track unique conversations between users
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_a_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    last_message_at TIMESTAMP WITH TIME ZONE,
    user_a_last_read_at TIMESTAMP WITH TIME ZONE,
    user_b_last_read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_conversation UNIQUE (user_a_id, user_b_id),
    CONSTRAINT ensure_ordered_users CHECK (user_a_id < user_b_id)
);

-- Indexes for performance
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_recipient_id ON messages(recipient_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX idx_messages_is_read ON messages(is_read);
CREATE INDEX idx_conversations_user_a_id ON conversations(user_a_id);
CREATE INDEX idx_conversations_user_b_id ON conversations(user_b_id);
CREATE INDEX idx_conversations_last_message_at ON conversations(last_message_at DESC);

-- Comments
COMMENT ON TABLE messages IS 'Stores direct messages between users';
COMMENT ON TABLE conversations IS 'Tracks conversations between user pairs (normalized to prevent duplicates)';
COMMENT ON COLUMN messages.is_read IS 'Message read status';
COMMENT ON COLUMN conversations.user_a_id IS 'First user (alphabetically ordered)';
COMMENT ON COLUMN conversations.user_b_id IS 'Second user (alphabetically ordered)';
COMMENT ON COLUMN conversations.last_message_at IS 'Timestamp of last message in this conversation';
