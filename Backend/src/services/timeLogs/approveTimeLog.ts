import { withDbContext } from '../../db/withDbContext.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../audit/audit.service.js';

export async function approveTimeLog(
  authUser: { personId: string },
  timeLogId: string
) {
  return withDbContext(
    {
      personId: authUser.personId
    },
    async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(`
        SELECT * FROM time_logs WHERE id = $1
      `, [timeLogId]);
      
      const beforeLog = beforeResult.rows[0];
      if (!beforeLog) throw new Error('Time log not found');

      await tx.query(`
        UPDATE time_logs
        SET approved = true,
            approved_by = current_setting('app.current_person_id')::uuid,
            approved_at = now()
        WHERE id = $1
      `, [timeLogId]);

      // Fetch after data
      const afterResult = await tx.query(`
        SELECT * FROM time_logs WHERE id = $1
      `, [timeLogId]);
      
      const afterLog = afterResult.rows[0];

      // Log the approval with before/after states
      const beforeData = extractFields(beforeLog, ['approved', 'approved_by', 'approved_at']);
      const afterData = extractFields(afterLog, ['approved', 'approved_by', 'approved_at']);
      await auditLog(tx, 'time_logs', timeLogId, 'UPDATE', beforeData, afterData, authUser.personId);
    }
  );
}

