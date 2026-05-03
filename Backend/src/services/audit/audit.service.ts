import { PoolClient } from 'pg';
import { logger } from '../../utils/logger.js';

/**
 * Audit Log Service
 * 
 * Automatically records all CRUD operations to audit_logs table with before/after data.
 * Designed to work within database transactions to ensure consistency.
 * 
 * Usage:
 *   await auditLog(client, 'persons', personId, 'CREATE', null, afterData, currentUserId);
 *   await auditLog(client, 'persons', personId, 'UPDATE', beforeData, afterData, currentUserId);
 *   await auditLog(client, 'persons', personId, 'DELETE', beforeData, null, currentUserId);
 */

export async function auditLog(
  client: PoolClient,
  entityType: string,
  entityId: string,
  action: 'CREATE' | 'UPDATE' | 'DELETE',
  beforeData: Record<string, any> | null,
  afterData: Record<string, any> | null,
  performedBy: string
): Promise<void> {
  try {
    await client.query(
      `
      INSERT INTO audit_logs (
        entity_type,
        entity_id,
        action,
        before_data,
        after_data,
        performed_by
      ) VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        entityType,
        entityId,
        action,
        beforeData ? JSON.stringify(beforeData) : null,
        afterData ? JSON.stringify(afterData) : null,
        performedBy
      ]
    );
  } catch (error) {
    logger.error({ error, entityType, entityId, action }, 'Failed to record audit log');
    // Don't throw - allow business operation to succeed even if audit fails
    // But log it for monitoring
  }
}

/**
 * Helper: Extract specified fields from a row object
 * Used to capture only relevant fields in before/after data
 */
export function extractFields(
  row: Record<string, any>,
  fields: string[]
): Record<string, any> {
  const result: Record<string, any> = {};
  for (const field of fields) {
    if (field in row) {
      result[field] = row[field];
    }
  }
  return result;
}

/**
 * Helper: Mask sensitive fields before storing in audit logs
 * PII like emails, phone numbers can be masked if needed
 */
export function maskSensitiveFields(
  data: Record<string, any>,
  sensitiveFields: string[] = ['password', 'token', 'secret']
): Record<string, any> {
  const masked = { ...data };
  for (const field of sensitiveFields) {
    if (field in masked) {
      masked[field] = '***REDACTED***';
    }
  }
  return masked;
}

/**
 * Audit Log Configuration for each entity type
 * Defines which fields should be tracked for each entity
 */
export const AUDIT_FIELD_CONFIGS = {
  persons: [
    'firstName',
    'lastName',
    'email',
    'phone',
    'address',
    'education',
    'portfolioUrl',
    'status',
    'onboardingDate',
    'offboardingDate'
  ],
  projects: [
    'name',
    'description',
    'status',
    'startDate',
    'endDate',
    'ownerId',
    'gitHubUrl'
  ],
  project_assignments: [
    'personId',
    'projectId',
    'allocation',
    'startDate',
    'endDate',
    'status',
    'approvalStatus'
  ],
  time_logs: [
    'personId',
    'projectId',
    'hours',
    'description',
    'logDate',
    'status',
    'approvalStatus',
    'approvedBy'
  ],
  documents: [
    'personId',
    'documentType',
    'fileName',
    'fileUrl',
    'version',
    'status'
  ],
  notifications: [
    'recipientId',
    'type',
    'subject',
    'status',
    'readAt'
  ]
};
