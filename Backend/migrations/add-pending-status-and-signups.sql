-- Add 'Pending' status to persons table CHECK constraint
ALTER TABLE persons DROP CONSTRAINT IF EXISTS persons_status_check;
ALTER TABLE persons ADD CONSTRAINT persons_status_check CHECK (status IN ('Active', 'Inactive', 'Pending'));

-- Create new signups table to track pending approvals
CREATE TABLE IF NOT EXISTS pending_signups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    phone VARCHAR(50),
    address TEXT,
    education TEXT,
    portfolio_url VARCHAR(500),
    submission_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    approved_by UUID REFERENCES persons(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create admin notifications table
CREATE TABLE IF NOT EXISTS admin_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN ('NEW_SIGNUP', 'SIGNUP_APPROVED', 'SIGNUP_REJECTED', 'OTHER')),
    signup_id UUID REFERENCES pending_signups(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    action_link VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP WITH TIME ZONE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_pending_signups_status ON pending_signups(approval_status);
CREATE INDEX IF NOT EXISTS idx_pending_signups_person ON pending_signups(person_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_admin ON admin_notifications(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_read ON admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_type ON admin_notifications(notification_type);
