import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';
import { AppError } from '../../utils/AppError.js';
import { sendNotification } from '../notifications/notification.service.js';

export const allocatePersonToProject = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { person_id, project_id, allocation_pct, role, start_date } = req.body;

    const allocation = await withDbContext({ personId }, async (tx) => {
      // RULE: Check current total allocation for this person
      const checkRes = await tx.query(
        `SELECT SUM(allocation_pct) as total FROM project_assignments WHERE person_id = $1 AND end_date IS NULL`,
        [person_id]
      );
      
      const currentTotal = parseInt(checkRes.rows[0].total || '0');
      if (currentTotal + parseInt(allocation_pct) > 100) {
        throw new AppError(`Total allocation cannot exceed 100%. Person is already at ${currentTotal}%`, 400);
      }

      // Get Project Name for notification
      const projectRes = await tx.query(`SELECT name FROM projects WHERE id = $1`, [project_id]);
      const projectName = projectRes.rows[0]?.name || 'a project';

      const result = await tx.query(
        `INSERT INTO project_assignments (person_id, project_id, allocation_pct, role, start_date)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [person_id, project_id, allocation_pct, role, start_date]
      );

      // Send notification after successful allocation
      await sendNotification({
        recipientId: person_id,
        title: 'New Project Assignment',
        message: `You have been assigned to ${projectName} as ${role} (${allocation_pct}% allocation).`,
        type: 'info',
        link: '/projects'
      });

      return result.rows[0];
    });

    res.status(201).json({ success: true, data: allocation });
  } catch (err) {
    next(err);
  }
};

export const getProjectAllocations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { projectId } = req.params;

    const allocations = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `SELECT pa.*, 
                p.first_name || ' ' || p.last_name as "personName",
                p.email as "personEmail"
         FROM project_assignments pa
         JOIN persons p ON pa.person_id = p.id
         WHERE pa.project_id = $1
         ORDER BY pa.start_date DESC`,
        [projectId]
      );
      return result.rows;
    });

    res.json({ success: true, data: allocations });
  } catch (err) {
    next(err);
  }
};

export const getPersonAllocations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { personId: targetPersonId } = req.params;

    const allocations = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `SELECT pa.*, 
                pr.name as "projectName",
                pr.status as "projectStatus"
         FROM project_assignments pa
         JOIN projects pr ON pa.project_id = pr.id
         WHERE pa.person_id = $1
         ORDER BY pa.start_date DESC`,
        [targetPersonId]
      );
      return result.rows;
    });

    res.json({ success: true, data: allocations });
  } catch (err) {
    next(err);
  }
};

export const updateAllocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;
    const { allocation_pct, role, end_date } = req.body;

    const allocation = await withDbContext({ personId }, async (tx) => {
      // If updating allocation_pct, check the new total
      if (allocation_pct) {
        const currentAlloc = await tx.query(
          `SELECT person_id, allocation_pct FROM project_assignments WHERE id = $1`,
          [id]
        );
        
        if (currentAlloc.rows.length === 0) {
          throw new AppError('Allocation not found', 404);
        }

        const targetPersonId = currentAlloc.rows[0].person_id;
        const oldAllocation = currentAlloc.rows[0].allocation_pct;

        const checkRes = await tx.query(
          `SELECT SUM(allocation_pct) as total FROM project_assignments 
           WHERE person_id = $1 AND id != $2 AND end_date IS NULL`,
          [targetPersonId, id]
        );
        
        const otherTotal = parseInt(checkRes.rows[0].total || '0');
        if (otherTotal + parseInt(allocation_pct) > 100) {
          throw new AppError(`Total allocation cannot exceed 100%. Person has ${otherTotal}% allocated to other projects`, 400);
        }
      }

      const result = await tx.query(
        `UPDATE project_assignments 
         SET allocation_pct = COALESCE($1, allocation_pct),
             role = COALESCE($2, role),
             end_date = COALESCE($3, end_date),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING *`,
        [allocation_pct, role, end_date, id]
      );
      return result.rows[0];
    });

    res.json({ success: true, data: allocation });
  } catch (err) {
    next(err);
  }
};

export const deleteAllocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;

    await withDbContext({ personId }, async (tx) => {
      await tx.query(`DELETE FROM project_assignments WHERE id = $1`, [id]);
    });

    res.json({ success: true, message: 'Allocation removed' });
  } catch (err) {
    next(err);
  }
};

export const getAllocationTimeline = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const result = await withDbContext({ personId }, async (tx) => {
      return tx.query(`
        SELECT 
          pa.id,
          p.first_name || ' ' || p.last_name as "personName",
          pr.name as "projectName",
          pa.start_date as "start",
          pa.end_date as "end",
          pa.allocation_pct as "percent"
        FROM project_assignments pa
        JOIN persons p ON pa.person_id = p.id
        JOIN projects pr ON pa.project_id = pr.id
        WHERE pa.end_date >= CURRENT_DATE OR pa.end_date IS NULL
        ORDER BY pa.start_date ASC
      `);
    });
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};
