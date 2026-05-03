import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/AppError.js';
import { withDbContext } from '../../db/withDbContext.js';

/**
 * Get all milestones for a specific project
 * GET /api/v1/projects/:projectId/milestones
 */
export const getMilestonesByProject = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { projectId } = req.params;
    const { status } = req.query;

    const milestones = await withDbContext({ personId }, async (tx) => {
      let query = `
        SELECT 
          m.id,
          m.project_id as "projectId",
          m.name,
          m.description,
          m.due_date as "dueDate",
          m.completed_date as "completedDate",
          m.status,
          m.created_at as "createdAt",
          m.updated_at as "updatedAt",
          p.name as "projectName"
        FROM milestones m
        JOIN projects p ON m.project_id = p.id
        WHERE m.project_id = $1
      `;
      const params: any[] = [projectId];

      if (status) {
        params.push(status);
        query += ` AND m.status = $${params.length}`;
      }

      query += ` ORDER BY m.due_date ASC, m.created_at ASC`;

      const result = await tx.query(query, params);
      return result.rows;
    });

    res.json({ success: true, data: milestones });
  } catch (err) {
    next(err);
  }
};

/**
 * Get a single milestone by ID
 * GET /api/v1/projects/milestones/:id
 */
export const getMilestoneById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;

    const milestone = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `SELECT 
          m.id,
          m.project_id as "projectId",
          m.name,
          m.description,
          m.due_date as "dueDate",
          m.completed_date as "completedDate",
          m.status,
          m.created_at as "createdAt",
          m.updated_at as "updatedAt",
          p.name as "projectName"
        FROM milestones m
        JOIN projects p ON m.project_id = p.id
        WHERE m.id = $1`,
        [id]
      );
      return result.rows[0] || null;
    });

    if (!milestone) {
      return next(new AppError('Milestone not found', 404));
    }

    res.json({ success: true, data: milestone });
  } catch (err) {
    next(err);
  }
};

/**
 * Create a new milestone
 * POST /api/v1/projects/:projectId/milestones
 */
export const createMilestone = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { projectId } = req.params;
    const { name, description, dueDate, status } = req.body;

    // Validate required fields
    if (!name || !dueDate) {
      return next(new AppError('Name and due date are required', 400));
    }

    // Validate status if provided
    const validStatuses = ['Not Started', 'In Progress', 'Completed'];
    if (status && !validStatuses.includes(status)) {
      return next(new AppError('Invalid status. Must be: Not Started, In Progress, or Completed', 400));
    }

    const milestone = await withDbContext({ personId }, async (tx) => {
      // Check if project exists
      const projectCheck = await tx.query('SELECT id FROM projects WHERE id = $1', [projectId]);
      if (projectCheck.rows.length === 0) {
        throw new AppError('Project not found', 404);
      }

      const result = await tx.query(
        `INSERT INTO milestones (project_id, name, description, due_date, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING 
           id,
           project_id as "projectId",
           name,
           description,
           due_date as "dueDate",
           completed_date as "completedDate",
           status,
           created_at as "createdAt",
           updated_at as "updatedAt"`,
        [projectId, name, description || null, dueDate, status || 'Not Started']
      );
      return result.rows[0];
    });

    res.status(201).json({ success: true, data: milestone });
  } catch (err) {
    next(err);
  }
};

/**
 * Update an existing milestone
 * PATCH /api/v1/projects/milestones/:id
 */
export const updateMilestone = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;
    const { name, description, dueDate, completedDate, status } = req.body;

    // Validate status if provided
    const validStatuses = ['Not Started', 'In Progress', 'Completed'];
    if (status && !validStatuses.includes(status)) {
      return next(new AppError('Invalid status. Must be: Not Started, In Progress, or Completed', 400));
    }

    const milestone = await withDbContext({ personId }, async (tx) => {
      // Check if milestone exists
      const milestoneCheck = await tx.query('SELECT id FROM milestones WHERE id = $1', [id]);
      if (milestoneCheck.rows.length === 0) {
        throw new AppError('Milestone not found', 404);
      }

      // Build dynamic update query
      const updates: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      if (name !== undefined) {
        updates.push(`name = $${paramCount++}`);
        values.push(name);
      }
      if (description !== undefined) {
        updates.push(`description = $${paramCount++}`);
        values.push(description);
      }
      if (dueDate !== undefined) {
        updates.push(`due_date = $${paramCount++}`);
        values.push(dueDate);
      }
      if (completedDate !== undefined) {
        updates.push(`completed_date = $${paramCount++}`);
        values.push(completedDate);
      }
      if (status !== undefined) {
        updates.push(`status = $${paramCount++}`);
        values.push(status);
        
        // Auto-set completed_date when status changes to Completed
        if (status === 'Completed' && completedDate === undefined) {
          updates.push(`completed_date = CURRENT_DATE`);
        }
      }

      if (updates.length === 0) {
        throw new AppError('No fields to update', 400);
      }

      updates.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);

      const result = await tx.query(
        `UPDATE milestones
         SET ${updates.join(', ')}
         WHERE id = $${paramCount}
         RETURNING 
           id,
           project_id as "projectId",
           name,
           description,
           due_date as "dueDate",
           completed_date as "completedDate",
           status,
           created_at as "createdAt",
           updated_at as "updatedAt"`,
        values
      );

      return result.rows[0];
    });

    res.json({ success: true, data: milestone });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete a milestone
 * DELETE /api/v1/projects/milestones/:id
 */
export const deleteMilestone = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;

    await withDbContext({ personId }, async (tx) => {
      // Check if milestone exists
      const milestoneCheck = await tx.query('SELECT id FROM milestones WHERE id = $1', [id]);
      if (milestoneCheck.rows.length === 0) {
        throw new AppError('Milestone not found', 404);
      }

      await tx.query('DELETE FROM milestones WHERE id = $1', [id]);
    });

    res.json({ success: true, message: 'Milestone deleted successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * Get milestone statistics for a project
 * GET /api/v1/projects/:projectId/milestones/stats
 */
export const getMilestoneStats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { projectId } = req.params;

    const stats = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Not Started') as "notStarted",
          COUNT(*) FILTER (WHERE status = 'In Progress') as "inProgress",
          COUNT(*) FILTER (WHERE status = 'Completed') as completed,
          COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status != 'Completed') as overdue
        FROM milestones
        WHERE project_id = $1`,
        [projectId]
      );

      return {
        total: parseInt(result.rows[0].total),
        notStarted: parseInt(result.rows[0].notStarted),
        inProgress: parseInt(result.rows[0].inProgress),
        completed: parseInt(result.rows[0].completed),
        overdue: parseInt(result.rows[0].overdue)
      };
    });

    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};
