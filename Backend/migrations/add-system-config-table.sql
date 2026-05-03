-- Create system_config table
CREATE TABLE IF NOT EXISTS system_config (
    key VARCHAR(50) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID REFERENCES persons(id)
);

-- Index for faster lookups (though table is small)
CREATE INDEX IF NOT EXISTS idx_system_config_key ON system_config(key);

-- Seed default configuration if not exists
INSERT INTO system_config (key, value)
VALUES 
    ('general', '{"companyName": "Uruti Hub", "supportEmail": "support@urutihub.com"}'::jsonb),
    ('timeTracking', '{"maxRetroactiveDays": 14, "minHoursPerDay": 0.25, "maxHoursPerDay": 24, "workingDaysPerWeek": 5, "escalationThresholdDays": 7}'::jsonb),
    ('documents', '{"maxFileSizeMB": 5, "allowedMimeTypes": ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png"]}'::jsonb),
    ('ui', '{"departments": ["Engineering", "Design", "Product", "Marketing", "Sales", "HR", "Finance"], "jobTitles": ["Developer", "Designer", "Product Manager", "Project Manager", "QA Engineer"]}'::jsonb),
    ('integrations', '{"slackWebhookUrl": "", "githubToken": "", "googleDomain": "", "googleAdminEmail": "", "googleClientEmail": "", "googlePrivateKey": "", "payrollApiUrl": "", "payrollApiKey": ""}'::jsonb)
ON CONFLICT (key) DO NOTHING;
