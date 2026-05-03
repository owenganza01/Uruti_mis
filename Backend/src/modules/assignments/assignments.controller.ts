import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';
import { AppError } from '../../utils/AppError.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../../services/audit/audit.service.js';

export const createAssignment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { person_id, supervisor_id, assignment_type, employment_type, start_date, hours_per_week, stipend_amount } = req.body;

    const assignment = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `INSERT INTO assignments (person_id, supervisor_id, assignment_type, employment_type, start_date, hours_per_week, stipend_amount, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending')
         RETURNING *`,
        [person_id, supervisor_id, assignment_type, employment_type, start_date, hours_per_week, stipend_amount]
      );
      
      const newAssignment = result.rows[0];

      // Log the creation
      const afterData = extractFields(newAssignment, ['id', 'person_id', 'supervisor_id', 'assignment_type', 'employment_type', 'status', 'start_date']);
      await auditLog(tx, 'assignments', newAssignment.id, 'CREATE', null, afterData, personId);

      return newAssignment;
    });

    res.status(201).json({ success: true, data: assignment });
  } catch (err) {
    next(err);
  }
};

export const getAllAssignments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { page = '1', limit = '10', status, assignment_type } = req.query;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const result = await withDbContext({ personId }, async (tx) => {
      let query = `
        SELECT a.*, 
               p.first_name || ' ' || p.last_name as "personName",
               s.first_name || ' ' || s.last_name as "supervisorName"
        FROM assignments a
        JOIN persons p ON a.person_id = p.id
        LEFT JOIN persons s ON a.supervisor_id = s.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (status) {
        params.push(status);
        query += ` AND a.status = $${params.length}`;
      }
      if (assignment_type) {
        params.push(assignment_type);
        query += ` AND a.assignment_type = $${params.length}`;
      }

      // Count query for total records
      const countQuery = query.replace(/SELECT a\.\*,.+as "supervisorName"/, 'SELECT COUNT(*) as total');
      const countResult = await tx.query(countQuery, params);
      const totalRecords = parseInt(countResult.rows[0].total);

      // Data query with pagination
      query += ` ORDER BY a.start_date DESC`;
      params.push(limitNum);
      query += ` LIMIT $${params.length}`;
      params.push(offset);
      query += ` OFFSET $${params.length}`;

      const dataResult = await tx.query(query, params);

      return {
        assignments: dataResult.rows,
        totalRecords,
        totalPages: Math.ceil(totalRecords / limitNum)
      };
    });

    res.json({ 
      success: true, 
      data: result.assignments,
      totalRecords: result.totalRecords,
      totalPages: result.totalPages,
      currentPage: pageNum
    });
  } catch (err) {
    next(err);
  }
};

export const updateAssignment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;
    const { supervisor_id, end_date, status, hours_per_week, stipend_amount } = req.body;

    const assignment = await withDbContext({ personId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM assignments WHERE id = $1`,
        [id]
      );
      const beforeAssignment = beforeResult.rows[0] ?? null;

      if (!beforeAssignment) throw new AppError('Assignment not found', 404);

      const result = await tx.query(
        `UPDATE assignments 
         SET supervisor_id = COALESCE($1, supervisor_id),
             end_date = COALESCE($2, end_date),
             status = COALESCE($3, status),
             hours_per_week = COALESCE($4, hours_per_week),
             stipend_amount = COALESCE($5, stipend_amount),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $6
         RETURNING *`,
        [supervisor_id, end_date, status, hours_per_week, stipend_amount, id]
      );
      
      const afterAssignment = result.rows[0];

      // Log the update with before/after states
      const beforeData = extractFields(beforeAssignment, AUDIT_FIELD_CONFIGS.project_assignments);
      const afterData = extractFields(afterAssignment, AUDIT_FIELD_CONFIGS.project_assignments);
      await auditLog(tx, 'assignments', id, 'UPDATE', beforeData, afterData, personId);

      return afterAssignment;
    });

    res.json({ success: true, data: assignment });
  } catch (err) {
    next(err);
  }
};

/**
 * Approve a pending assignment (change status from 'Pending' to 'Active')
 * PATCH /api/v1/assignments/:id/approve
 * 
 * Implements FR-PA-004: Multi-level approval workflows for assignments
 * Only managers/supervisors can approve
 */
export const approveAssignment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;

    const assignment = await withDbContext({ personId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM assignments WHERE id = $1`,
        [id]
      );
      const beforeAssignment = beforeResult.rows[0] ?? null;

      if (!beforeAssignment) throw new AppError('Assignment not found', 404);

      if (beforeAssignment.status !== 'Pending') {
        throw new AppError(`Cannot approve assignment with status '${beforeAssignment.status}'. Only 'Pending' assignments can be approved.`, 409);
      }

      const result = await tx.query(
        `UPDATE assignments 
         SET status = 'Active',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      
      const afterAssignment = result.rows[0];

      // Log the approval
      const beforeData = extractFields(beforeAssignment, ['status']);
      const afterData = extractFields(afterAssignment, ['status']);
      await auditLog(tx, 'assignments', id, 'UPDATE', beforeData, afterData, personId);

      return afterAssignment;
    });

    res.json({ success: true, data: assignment, message: 'Assignment approved and activated' });
  } catch (err) {
    next(err);
  }
};

/**
 * Reject a pending assignment (change status from 'Pending' to 'Cancelled')
 * PATCH /api/v1/assignments/:id/reject
 * 
 * Implements FR-PA-004: Multi-level approval workflows for assignments
 * Only managers/supervisors can reject
 */
export const rejectAssignment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;
    const { reason } = req.body;

    const assignment = await withDbContext({ personId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM assignments WHERE id = $1`,
        [id]
      );
      const beforeAssignment = beforeResult.rows[0] ?? null;

      if (!beforeAssignment) throw new AppError('Assignment not found', 404);

      if (beforeAssignment.status !== 'Pending') {
        throw new AppError(`Cannot reject assignment with status '${beforeAssignment.status}'. Only 'Pending' assignments can be rejected.`, 409);
      }

      const result = await tx.query(
        `UPDATE assignments 
         SET status = 'Cancelled',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      
      const afterAssignment = result.rows[0];

      // Log the rejection
      const beforeData = extractFields(beforeAssignment, ['status']);
      const afterData = extractFields(afterAssignment, ['status']);
      await auditLog(tx, 'assignments', id, 'UPDATE', beforeData, afterData, personId);

      return afterAssignment;
    });

    res.json({ success: true, data: assignment, message: 'Assignment rejected', reason });
  } catch (err) {
    next(err);
  }
};
