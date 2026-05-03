import { Request, Response, NextFunction } from 'express';
import { approveTimeLog } from '../services/timeLogs/approveTimeLog.js';
import { createTimeLog } from '../services/timeLogs/createTimeLog.js';
import { withDbContext } from '../db/withDbContext.js';
import { sendNotification } from '../modules/notifications/notification.service.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../services/audit/audit.service.js';
import { AppError } from '../utils/AppError.js';

export async function approve(req: Request, res: Response, next: NextFunction) {
  try {
    const personId = req.user!.personId;
    await approveTimeLog({ personId }, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const personId = req.user!.personId;
    const result = await createTimeLog({ personId }, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMyLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const personId = req.user!.personId;
    const { page = '1', limit = '10', status, project_id } = req.query;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const result = await withDbContext({ personId }, async (tx) => {
      let query = `
        SELECT 
          tl.id,
          tl.date,
          tl.hours,
          tl.activity_type,
          tl.description,
          tl.approved,
          tl.project_id,
          p.name as project_name
        FROM time_logs tl
        JOIN projects p ON tl.project_id = p.id
        WHERE tl.person_id = current_setting('app.current_person_id')::uuid
      `;
      const params: any[] = [];

      if (status) {
        params.push(status);
        query += ` AND tl.approved = $${params.length}::boolean`;
      }
      if (project_id) {
        params.push(project_id);
        query += ` AND tl.project_id = $${params.length}`;
      }

      // Count query for total records
      const countQuery = query.replace(/SELECT\s+tl\.id[\s\S]+?FROM/, 'SELECT COUNT(*) as total FROM');
      const countResult = await tx.query(countQuery, params);
      const totalRecords = parseInt(countResult.rows[0].total);

      // Data query with pagination
      query += ` ORDER BY tl.date DESC, tl.created_at DESC`;
      params.push(limitNum);
      query += ` LIMIT $${params.length}`;
      params.push(offset);
      query += ` OFFSET $${params.length}`;

      const dataResult = await tx.query(query, params);

      return {
        logs: dataResult.rows,
        totalRecords,
        totalPages: Math.ceil(totalRecords / limitNum)
      };
    });

    res.json({ 
      success: true, 
      data: result.logs,
      totalRecords: result.totalRecords,
      totalPages: result.totalPages,
      currentPage: pageNum
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Update a time log (only if not yet approved)
 * PATCH /api/v1/time-logs/:id
 * 
 * Allows editing of hours, description, and activity_type for unapproved time logs.
 * Implementation of FR-TA-006: Time log editing with audit trail
 */
export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;
    const { hours, description, activity_type } = req.body;

    // Validate time log can be edited
    if (hours !== undefined && (hours < 0.25 || hours > 24)) {
      throw new AppError('Hours must be between 0.25 and 24', 400);
    }

    if (activity_type !== undefined) {
      const validActivityTypes = ['Development', 'Design', 'Testing', 'Documentation', 'Meeting', 'Training'];
      if (!validActivityTypes.includes(activity_type)) {
        throw new AppError(`Activity type must be one of: ${validActivityTypes.join(', ')}`, 400);
      }
    }

    const result = await withDbContext({ personId }, async (tx) => {
      // Fetch the current time log
      const getCurrentResult = await tx.query(
        `SELECT * FROM time_logs WHERE id = $1 AND person_id = $2`,
        [id, personId]
      );
      
      const currentLog = getCurrentResult.rows[0];
      if (!currentLog) {
        throw new AppError('Time log not found or you do not have permission to edit it', 404);
      }

      // Only allow editing if not approved
      if (currentLog.approved) {
        throw new AppError('Cannot edit an approved time log. Please contact your manager to modify it.', 409);
      }

      // Build dynamic update query
      const updates: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      if (hours !== undefined) {
        updates.push(`hours = $${paramCount++}`);
        values.push(hours);
      }
      if (description !== undefined) {
        updates.push(`description = $${paramCount++}`);
        values.push(description);
      }
      if (activity_type !== undefined) {
        updates.push(`activity_type = $${paramCount++}`);
        values.push(activity_type);
      }

      if (updates.length === 0) {
        throw new AppError('No fields to update', 400);
      }

      updates.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);

      // Execute update
      const updateResult = await tx.query(
        `UPDATE time_logs 
         SET ${updates.join(', ')}
         WHERE id = $${paramCount}
         RETURNING *`,
        values
      );

      const updatedLog = updateResult.rows[0];

      // Log the update with before/after states
      const beforeData = extractFields(currentLog, AUDIT_FIELD_CONFIGS.time_logs);
      const afterData = extractFields(updatedLog, AUDIT_FIELD_CONFIGS.time_logs);
      await auditLog(tx, 'time_logs', id, 'UPDATE', beforeData, afterData, personId);

      return updatedLog;
    });

    res.json({ 
      success: true, 
      data: result,
      message: 'Time log updated successfully. Audit trail recorded.' 
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Fetch time logs pending approval for a manager's projects/subordinates
 * GET /api/v1/time-logs/pending
 */
export async function getPendingApprovals(req: Request, res: Response, next: NextFunction) {
  try {
    const managerId = req.user!.personId;
    const { page = '1', limit = '10' } = req.query;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const result = await withDbContext({ personId: managerId }, async (tx) => {
      // Logic: Get logs for projects owned by this manager OR assignments where this person is the supervisor
      // For MVP, we'll focus on projects where the user is the 'owner_id'
      const query = `
        SELECT 
          tl.id,
          tl.date,
          tl.hours,
          tl.activity_type,
          tl.description,
          tl.person_id,
          tl.project_id,
          p.name as project_name,
          per.first_name || ' ' || per.last_name as person_name
        FROM time_logs tl
        JOIN projects p ON tl.project_id = p.id
        JOIN persons per ON tl.person_id = per.id
        WHERE p.owner_id = current_setting('app.current_person_id')::uuid
        AND tl.approved = false
        ORDER BY tl.date DESC, tl.created_at DESC
        LIMIT $1 OFFSET $2
      `;
      
      const countQuery = `
        SELECT COUNT(*) as total
        FROM time_logs tl
        JOIN projects p ON tl.project_id = p.id
        WHERE p.owner_id = current_setting('app.current_person_id')::uuid
        AND tl.approved = false
      `;

      const dataResult = await tx.query(query, [limitNum, offset]);
      const countResult = await tx.query(countQuery);
      
      return {
        logs: dataResult.rows,
        totalRecords: parseInt(countResult.rows[0].total)
      };
    });

    res.json({ 
      success: true, 
      data: result.logs,
      totalRecords: result.totalRecords,
      totalPages: Math.ceil(result.totalRecords / limitNum),
      currentPage: pageNum
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Reject a time log with a reason
 * PATCH /api/v1/time-logs/:id/reject
 */
export async function reject(req: Request, res: Response, next: NextFunction) {
  try {
    const managerId = req.user!.personId;
    const { id } = req.params;
    const { reason } = req.body;

    await withDbContext({ personId: managerId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM time_logs WHERE id = $1`,
        [id]
      );
      const beforeLog = beforeResult.rows[0];

      if (!beforeLog) {
        throw new AppError('Time log not found', 404);
      }

      // Update approved to false and append rejection reason to description
      const updateResult = await tx.query(`
        UPDATE time_logs 
        SET approved = false, 
            description = description || '\\nREJECTION REASON: ' || $1,
            updated_at = now()
        WHERE id = $2
        RETURNING *
      `, [reason || 'No reason provided', id]);

      const afterLog = updateResult.rows[0];

      // Log the rejection with before/after states
      const beforeData = extractFields(beforeLog, ['approved', 'description']);
      const afterData = extractFields(afterLog, ['approved', 'description']);
      await auditLog(tx, 'time_logs', id, 'UPDATE', beforeData, afterData, managerId);

      if (updateResult.rows.length > 0) {
        await sendNotification({
          recipientId: updateResult.rows[0].person_id,
          title: 'Time Log Rejected',
          message: `Your time log was rejected. Reason: ${reason || 'No reason provided'}`,
          type: 'error'
        });
      }
    });
    
    res.status(200).json({ 
      success: true, 
      message: 'Time log rejected successfully. Audit trail recorded.' 
    });
  } catch (err) {
    next(err);
  }
}
