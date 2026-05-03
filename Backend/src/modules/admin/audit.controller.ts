import { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

/**
 * Get all system audit logs
 * GET /api/v1/admin/audit-logs
 */
export const getAllAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { 
      entity_type, 
      action, 
      page = '1', 
      limit = '20' 
    } = req.query;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (entity_type) {
      conditions.push(`al.entity_type = $${idx++}`);
      values.push(entity_type);
    }

    if (action) {
      conditions.push(`al.action = $${idx++}`);
      values.push(action);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        al.id,
        al.entity_type,
        al.entity_id,
        al.action,
        al.before_data,
        al.after_data,
        al.performed_at,
        p.first_name || ' ' || p.last_name as performer_name,
        p.email as performer_email
      FROM audit_logs al
      LEFT JOIN persons p ON al.performed_by = p.id
      ${whereClause}
      ORDER BY al.performed_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const countQuery = `SELECT COUNT(*) FROM audit_logs al ${whereClause}`;

    const [logsRes, countRes] = await Promise.all([
      pool.query(query, [...values, limitNum, offset]),
      pool.query(countQuery, values)
    ]);

    res.json({
      success: true,
      data: logsRes.rows,
      total: parseInt(countRes.rows[0].count),
      page: pageNum,
      totalPages: Math.ceil(parseInt(countRes.rows[0].count) / limitNum)
    });
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    next(new AppError('Failed to fetch audit logs', 500));
  }
};
