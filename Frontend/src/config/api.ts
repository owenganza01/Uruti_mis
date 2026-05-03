/**
 * Application Configuration
 * Centralized configuration for environment variables
 */

// API Configuration
const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  // In production, do not fall back to localhost to prevent silent failures
  if (import.meta.env.PROD && !envUrl) {
    throw new Error('Missing VITE_API_BASE_URL environment variable');
  }
  return envUrl || 'http://localhost:3001';
};

export const API_BASE_URL = getApiBaseUrl();
export const API_VERSION = import.meta.env.VITE_API_VERSION || 'v1';
export const API_URL = `${API_BASE_URL}/api/${API_VERSION}`;

// Application Configuration
export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Uruti Hub PPMS';
export const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0';

// File Upload Limits (in MB)
export const MAX_FILE_SIZE_MB = Number(import.meta.env.VITE_MAX_FILE_SIZE_MB) || 5;
export const MAX_CSV_SIZE_MB = Number(import.meta.env.VITE_MAX_CSV_SIZE_MB) || 5;

// Convert to bytes for comparisons
export const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024;
export const MAX_CSV_SIZE = MAX_CSV_SIZE_MB * 1024 * 1024;

// Feature Flags
export const ENABLE_NOTIFICATIONS = import.meta.env.VITE_ENABLE_NOTIFICATIONS === 'true';
export const ENABLE_DOCUMENT_VERSIONING = import.meta.env.VITE_ENABLE_DOCUMENT_VERSIONING === 'true';

// API Endpoints
export const ENDPOINTS = {
  // Auth
  AUTH: {
    BASE: `${API_URL}/auth`,
    LOGIN: `${API_URL}/auth/login`,
    SIGNUP: `${API_URL}/auth/signup`,
    LOGOUT: `${API_URL}/auth/logout`,
    ME: `${API_URL}/users/me`,
    FORGOT_PASSWORD: `${API_URL}/auth/forgot-password`,
    RESET_PASSWORD: `${API_URL}/auth/reset-password`,
    MFA_LOGIN: `${API_URL}/auth/mfa-login`,
    SSO_LOGIN: `${API_URL}/auth/sso/login`,
  },
  
  // Users
  USERS: {
    BASE: `${API_URL}/users`,
    PREFERENCES: `${API_URL}/users/preferences`,
    CHANGE_PASSWORD: `${API_URL}/users/change-password`,
    SUPERVISORS: `${API_URL}/users/supervisors`,
  },
  
  // Admin
  ADMIN: {
    USERS: `${API_URL}/admin/users`,
    CONFIG: `${API_URL}/admin/config`,
    HEALTH: `${API_URL}/admin/health`,
    AUDIT_LOGS: `${API_URL}/admin/audit-logs`,
    TRIGGER_ESCALATIONS: `${API_URL}/admin/trigger-escalations`,
  },
  
  // Persons
  PERSONS: {
    BASE: `${API_URL}/persons`,
    BULK_IMPORT: `${API_URL}/persons/bulk-import`,
    EXPORT: `${API_URL}/persons/export`,
  },
  
  // Projects
  PROJECTS: {
    BASE: `${API_URL}/projects`,
    MY_PROJECTS: `${API_URL}/projects/my-projects`,
    ALLOCATE: `${API_URL}/projects/allocate`,
    TIMELINE: `${API_URL}/projects/timeline`,
    GITHUB_SYNC: (id: string) => `${API_URL}/projects/${id}/github-sync`,
  },
  
  // Time Logs
  TIME_LOGS: {
    BASE: `${API_URL}/time-logs`,
    PENDING: `${API_URL}/time-logs/pending`,
  },
  
  // Documents
  DOCUMENTS: {
    BASE: `${API_URL}/documents`,
    PERSON: (personId: string | number) => `${API_URL}/documents/person/${personId}`,
    DOWNLOAD: (documentId: string | number) => `${API_URL}/documents/download/${documentId}`,
    DELETE: (documentId: string | number) => `${API_URL}/documents/${documentId}`,
    VERSIONS: (personId: string | number, documentType: string) => 
      `${API_URL}/documents/versions/${personId}/${documentType}`,
    STATS: (personId: string | number) => `${API_URL}/documents/stats/${personId}`,
    CHANGELOG: (personId: string | number) => `${API_URL}/documents/changelog/${personId}`,
    COMPARE: (documentId1: string | number, documentId2: string | number) => 
      `${API_URL}/documents/compare/${documentId1}/${documentId2}`,
  },
  
  // Assignments
  ASSIGNMENTS: {
    BASE: `${API_URL}/assignments`,
  },
  
  // Notifications
  NOTIFICATIONS: {
    BASE: `${API_URL}/notifications`,
    READ: (id: string | number) => `${API_URL}/notifications/${id}/read`,
    READ_ALL: `${API_URL}/notifications/read-all`,
  },
  
  // Messages
  MESSAGES: {
    BASE: `${API_URL}/messages`,
    SEND: `${API_URL}/messages/send`,
    CONVERSATIONS: `${API_URL}/messages/conversations`,
    CONVERSATION: (otherId: string) => `${API_URL}/messages/${otherId}`,
    UNREAD_COUNT: `${API_URL}/messages/unread/count`,
    DELETE: (messageId: string) => `${API_URL}/messages/${messageId}`,
  },
  
  // Chat Groups
  CHAT_GROUPS: {
    BASE: `${API_URL}/chat-groups`,
    DETAILS: (groupId: string | number) => `${API_URL}/chat-groups/${groupId}`,
    MEMBERS: (groupId: string | number) => `${API_URL}/chat-groups/${groupId}/members`,
    MESSAGES: (groupId: string | number) => `${API_URL}/chat-groups/${groupId}/messages`,
    MARK_READ: (messageId: string | number) => `${API_URL}/chat-groups/messages/${messageId}/read`,
  },
  
  // Dashboard
  DASHBOARD: {
    STATS: `${API_URL}/dashboard/stats`,
  },
  
  // Reports
  REPORTS: {
    WEEKLY_DIGEST: `${API_URL}/reports/weekly-digest`,
    SEND_WEEKLY_DIGEST: `${API_URL}/reports/weekly-digest/send`,
    DOWNLOAD_PDF: `${API_URL}/reports/weekly-digest/pdf`,
    PAYROLL_PREVIEW: `${API_URL}/reports/payroll-preview`,
    PAYROLL_SYNC: `${API_URL}/reports/payroll-sync`,
  },
  
  // AI
  AI: {
    BASE: `${API_URL}/ai`,
    COMMAND: `${API_URL}/ai/command`,
    AVAILABLE_PEOPLE: `${API_URL}/ai/available-people`,
    RISK_PROJECTS: `${API_URL}/ai/risk-projects`,
    PROJECT_HEALTH: `${API_URL}/ai/project-health`,
    PROCESS_FORM_COMMAND: `${API_URL}/ai/process-form-command`,
    PREDICTIVE_INSIGHTS: `${API_URL}/ai/predictive-insights`,
  },
};

// Helper function to build query params
export const buildQueryString = (params: Record<string, any>): string => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, String(value));
    }
  });
  return queryParams.toString();
};

// Helper function to build URL with query params
export const buildUrl = (baseUrl: string, params?: Record<string, any>): string => {
  if (!params) return baseUrl;
  const queryString = buildQueryString(params);
  return queryString ? `${baseUrl}?${queryString}` : baseUrl;
};
