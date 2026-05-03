import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';
import { payrollService } from '../../services/integrations/payroll.service.js';

export const getPayrollPreview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    
    const report = await withDbContext({ personId }, async (tx) => {
      // Calculate approved hours * hourly rate (derived from stipend)
      // Assumption: Stipend is monthly, we calculate based on 160h standard or actuals
      return tx.query(`
        SELECT 
          p.id as "personId",
          p.first_name || ' ' || p.last_name as name,
          p.email,
          a.stipend_amount as "monthlyBase",
          SUM(tl.hours) as "totalHours",
          (a.stipend_amount / 160 * SUM(tl.hours)) as "calculatedPay"
        FROM persons p
        JOIN assignments a ON p.id = a.person_id
        JOIN time_logs tl ON p.id = tl.person_id
        WHERE tl.approved = true 
          AND tl.date >= date_trunc('month', current_date)
          AND a.status = 'Active'
        GROUP BY p.id, a.stipend_amount
      `);
    });

    res.json({ success: true, data: report.rows });
  } catch (err) { next(err); }
};

export const runPayrollSync = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { data } = req.body; // Array of calculated payables from the preview
    const result = await payrollService.syncStipends(data);
    res.json({ success: true, result });
  } catch (err) { next(err); }
};
