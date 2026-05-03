import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';
import { emailService } from '../../services/email/email.service.js';
import { generateWeeklyReportPDF } from '../../services/pdf/pdf.service.js';

/**
 * Helper to get date range for the current week (Monday to Sunday)
 */
const getWeekRange = () => {
  const curr = new Date();
  const first = curr.getDate() - curr.getDay() + 1; // First day is the day of the month - the day of the week + 1
  const last = first + 6; // last day is the first day + 6

  const startDate = new Date(curr.setDate(first)).toISOString().split('T')[0];
  const endDate = new Date(curr.setDate(last)).toISOString().split('T')[0];
  return { startDate, endDate };
};

/**
 * Generate weekly team stats
 * - For managers: returns their direct reports only
 * - For admins: returns all team reports (with optional supervisorId filter)
 */
export const getWeeklyManagerReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user!.role;
    const userId = req.user!.personId;
    const { startDate, endDate } = getWeekRange();
    
    // Optional filter for supervisor/manager (query parameter)
    const supervisorIdFilter = req.query.supervisorId ? parseInt(req.query.supervisorId as string) : null;
    
    // Determine which supervisors' data to fetch
    let supervisorIds: (string | number)[] = [];
    
    if (userRole === 'admin') {
      if (supervisorIdFilter) {
        // Admin filtering for specific manager
        supervisorIds = [supervisorIdFilter];
      } else {
        // Admin getting all reports - fetch all supervisors
        const supervisorRes = await withDbContext({ personId: userId }, async (tx) => {
          return tx.query(`
            SELECT DISTINCT supervisor_id FROM assignments WHERE supervisor_id IS NOT NULL
          `);
        });
        supervisorIds = supervisorRes.rows.map((row: any) => row.supervisor_id);
      }
    } else {
      // Manager can only view their own team
      supervisorIds = [userId];
    }
    
    if (supervisorIds.length === 0) {
      return res.json({
        success: true,
        data: {
          startDate,
          endDate,
          teamStats: [],
          supervisors: []
        }
      });
    }

    const stats = await withDbContext({ personId: userId }, async (tx) => {
      // For each supervisor, get their team stats
      const placeholders = supervisorIds.map((_, i) => `$${i + 1}`).join(',');
      
      const query = `
        SELECT 
          a.supervisor_id,
          supervisor.first_name || ' ' || supervisor.last_name as supervisor_name,
          p.id as person_id,
          p.first_name || ' ' || p.last_name as name,
          p.email,
          COALESCE(SUM(tl.hours), 0) as total_hours,
          ARRAY_AGG(DISTINCT proj.name) FILTER (WHERE proj.name IS NOT NULL) as projects
        FROM persons p
        JOIN assignments a ON p.id = a.person_id
        LEFT JOIN time_logs tl ON p.id = tl.person_id 
          AND tl.date >= $${supervisorIds.length + 1} AND tl.date <= $${supervisorIds.length + 2}
        LEFT JOIN projects proj ON tl.project_id = proj.id
        LEFT JOIN persons supervisor ON a.supervisor_id = supervisor.id
        WHERE a.supervisor_id IN (${placeholders}) AND a.status = 'Active'
        GROUP BY a.supervisor_id, supervisor.first_name, supervisor.last_name, p.id, p.first_name, p.last_name, p.email
        ORDER BY a.supervisor_id, total_hours DESC
      `;

      const result = await tx.query(query, [...supervisorIds, startDate, endDate]);
      return result.rows;
    });

    // Group results by supervisor
    const grouped: { [key: number]: any } = {};
    stats.forEach((stat: any) => {
      if (!grouped[stat.supervisor_id]) {
        grouped[stat.supervisor_id] = {
          supervisorId: stat.supervisor_id,
          supervisorName: stat.supervisor_name,
          teamStats: []
        };
      }
      grouped[stat.supervisor_id].teamStats.push({
        person_id: stat.person_id,
        name: stat.name,
        email: stat.email,
        total_hours: stat.total_hours,
        projects: stat.projects
      });
    });

    const result = Object.values(grouped);

    res.json({
      success: true,
      data: {
        startDate,
        endDate,
        isAdmin: userRole === 'admin',
        supervisorCount: result.length,
        reports: result
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Trigger the email send for the weekly report
 * Note: Only managers can send emails (not admins)
 */
export const sendWeeklyManagerEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user!.role;
    const managerId = req.user!.personId;
    
    // Only managers can send emails for their team
    if (userRole !== 'manager') {
      return res.status(403).json({
        success: false,
        message: 'Only managers can send weekly digest emails'
      });
    }

    const { startDate, endDate } = getWeekRange();

    // 1. Get Manager Details
    const managerRes = await withDbContext({ personId: managerId }, async (tx) => {
      return tx.query('SELECT first_name, email FROM persons WHERE id = $1', [managerId]);
    });
    const manager = managerRes.rows[0];

    // 2. Get Stats (Reuse logic via internal call or duplicated query for simplicity in MVP)
    const stats = await withDbContext({ personId: managerId }, async (tx) => {
      const query = `
        SELECT 
          p.first_name || ' ' || p.last_name as name,
          COALESCE(SUM(tl.hours), 0) as "totalHours",
          ARRAY_AGG(DISTINCT proj.name) FILTER (WHERE proj.name IS NOT NULL) as projects
        FROM persons p
        JOIN assignments a ON p.id = a.person_id
        LEFT JOIN time_logs tl ON p.id = tl.person_id 
          AND tl.date >= $2 AND tl.date <= $3
        LEFT JOIN projects proj ON tl.project_id = proj.id
        WHERE a.supervisor_id = $1 AND a.status = 'Active'
        GROUP BY p.id, p.first_name, p.last_name
      `;
      const result = await tx.query(query, [managerId, startDate, endDate]);
      return result.rows;
    });

    // 3. Send Email
    await emailService.sendWeeklyDigest(
      manager.email, 
      manager.first_name, 
      startDate, 
      endDate, 
      stats
    );

    res.json({
      success: true,
      message: 'Weekly digest email sent successfully'
    });

  } catch (error) {
    next(error);
  }
};

/**
 * Download Weekly Report as PDF
 * - For managers: downloads their team's report
 * - For admins: downloads all reports or specific manager's report
 */
export const downloadWeeklyReportPDF = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user!.role;
    const userId = req.user!.personId;
    const { startDate, endDate } = getWeekRange();
    
    // Optional filter for supervisor/manager (query parameter)
    const supervisorIdFilter = req.query.supervisorId ? parseInt(req.query.supervisorId as string) : null;

    // Determine which supervisors' data to fetch
    let supervisorIds: (string | number)[] = [];
    
    if (userRole === 'admin') {
      if (supervisorIdFilter) {
        supervisorIds = [supervisorIdFilter];
      } else {
        const supervisorRes = await withDbContext({ personId: userId }, async (tx) => {
          return tx.query(`
            SELECT DISTINCT supervisor_id FROM assignments WHERE supervisor_id IS NOT NULL
          `);
        });
        supervisorIds = supervisorRes.rows.map((row: any) => row.supervisor_id);
      }
    } else {
      supervisorIds = [userId];
    }

    if (supervisorIds.length === 0) {
      return res.json({ error: 'No supervisor data found' });
    }

    // Get all stats for the supervisors
    const stats = await withDbContext({ personId: userId }, async (tx) => {
      const placeholders = supervisorIds.map((_, i) => `$${i + 1}`).join(',');
      
      const query = `
        SELECT 
          a.supervisor_id,
          supervisor.first_name || ' ' || supervisor.last_name as supervisor_name,
          p.first_name || ' ' || p.last_name as name,
          COALESCE(SUM(tl.hours), 0) as total_hours,
          ARRAY_AGG(DISTINCT proj.name) FILTER (WHERE proj.name IS NOT NULL) as projects
        FROM persons p
        JOIN assignments a ON p.id = a.person_id
        LEFT JOIN time_logs tl ON p.id = tl.person_id 
          AND tl.date >= $${supervisorIds.length + 1} AND tl.date <= $${supervisorIds.length + 2}
        LEFT JOIN projects proj ON tl.project_id = proj.id
        LEFT JOIN persons supervisor ON a.supervisor_id = supervisor.id
        WHERE a.supervisor_id IN (${placeholders}) AND a.status = 'Active'
        GROUP BY a.supervisor_id, supervisor.first_name, supervisor.last_name, p.first_name, p.last_name
        ORDER BY a.supervisor_id, total_hours DESC
      `;
      const result = await tx.query(query, [...supervisorIds, startDate, endDate]);
      return result.rows;
    });

    // Group by supervisor for PDF generation
    const grouped: { [key: number]: any } = {};
    stats.forEach((stat: any) => {
      if (!grouped[stat.supervisor_id]) {
        grouped[stat.supervisor_id] = {
          supervisorName: stat.supervisor_name,
          teamStats: []
        };
      }
      grouped[stat.supervisor_id].teamStats.push({
        name: stat.name,
        total_hours: stat.total_hours,
        projects: stat.projects
      });
    });

    const reportTitle = userRole === 'admin' && !supervisorIdFilter 
      ? 'System-Wide Weekly Reports' 
      : `Weekly Report - ${Object.values(grouped)[0]?.supervisorName || 'Report'}`;

    // Generate PDF with all grouped data
    generateWeeklyReportPDF(res, startDate, endDate, reportTitle, Object.values(grouped));

  } catch (error) {
    next(error);
  }
};
