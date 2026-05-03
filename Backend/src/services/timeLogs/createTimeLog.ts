import { withDbContext } from '../../db/withDbContext.js';
import { AppError } from '../../utils/AppError.js';
import { systemConfig } from '../config/config.service.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../audit/audit.service.js';

export async function createTimeLog(
  authUser: { personId: string },
  input: {
    projectId: string;
    hours: number;
    workDate: string;
    activityType: string;
    description: string;
  }
) {
  // 1. Validate Retroactive Date
  const { maxRetroactiveDays } = systemConfig.get().timeTracking;
  const workDate = new Date(input.workDate);
  const today = new Date();
  
  // Reset time portions for comparison
  workDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const diffTime = today.getTime() - workDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (workDate > today) {
    throw new AppError('Cannot log time for future dates', 400);
  }

  if (diffDays > maxRetroactiveDays) {
    throw new AppError(`Cannot log time older than ${maxRetroactiveDays} days`, 400);
  }

  // 2. Insert
  return withDbContext(
    {
      personId: authUser.personId
    },
    async (tx) => {
      const { rows } = await tx.query(`
        INSERT INTO time_logs (
          person_id,
          project_id,
          hours,
          date,
          activity_type,
          description
        )
        VALUES (
          current_setting('app.current_person_id')::uuid,
          $1, $2, $3, $4, $5
        )
        RETURNING *
      `, [input.projectId, input.hours, input.workDate, input.activityType, input.description]);

      const newLog = rows[0];

      // Log the creation to audit_logs
      const afterData = extractFields(newLog, AUDIT_FIELD_CONFIGS.time_logs);
      await auditLog(tx, 'time_logs', newLog.id, 'CREATE', null, afterData, authUser.personId);

      return newLog;
    }
  );
}
