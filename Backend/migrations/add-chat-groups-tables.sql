-- Add Chat Groups Tables
-- Stores group chat functionality for manager-created groups

-- Chat Groups Table: Store group information
CREATE TABLE IF NOT EXISTS chat_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Group Members Table: Track group membership
CREATE TABLE IF NOT EXISTS group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT unique_group_member UNIQUE(group_id, user_id)
);

-- Group Messages Table: Store group messages
CREATE TABLE IF NOT EXISTS group_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Group Message Read Status Table: Track who read which messages
CREATE TABLE IF NOT EXISTS group_message_reads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES group_messages(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_message_read UNIQUE(message_id, user_id)
);

-- Indexes for performance
CREATE INDEX idx_chat_groups_created_by ON chat_groups(created_by);
CREATE INDEX idx_chat_groups_is_active ON chat_groups(is_active);
CREATE INDEX idx_group_members_group_id ON group_members(group_id);
CREATE INDEX idx_group_members_user_id ON group_members(user_id);
CREATE INDEX idx_group_members_is_active ON group_members(is_active);
CREATE INDEX idx_group_messages_group_id ON group_messages(group_id);
CREATE INDEX idx_group_messages_sender_id ON group_messages(sender_id);
CREATE INDEX idx_group_messages_created_at ON group_messages(created_at DESC);
CREATE INDEX idx_group_message_reads_message_id ON group_message_reads(message_id);
CREATE INDEX idx_group_message_reads_user_id ON group_message_reads(user_id);

-- Comments
COMMENT ON TABLE chat_groups IS 'Stores group chat information created by managers';
COMMENT ON TABLE group_members IS 'Tracks which users are members of which groups';
COMMENT ON TABLE group_messages IS 'Stores all messages sent in groups';
COMMENT ON TABLE group_message_reads IS 'Tracks read receipts for group messages';
COMMENT ON COLUMN chat_groups.created_by IS 'User who created the group (typically a manager)';
COMMENT ON COLUMN chat_groups.is_active IS 'Whether the group is active (can be deactivated without deleting)';
COMMENT ON COLUMN group_members.left_at IS 'Timestamp when user left the group (NULL if still a member)';
COMMENT ON COLUMN group_members.is_active IS 'Whether the membership is active';
COMMENT ON COLUMN group_messages.deleted_at IS 'Soft delete timestamp for messages';
