import { Router } from 'express';
import { getWeeklyManagerReport, sendWeeklyManagerEmail, downloadWeeklyReportPDF } from './reports.controller.js';
import { getPayrollPreview, runPayrollSync } from './payroll.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(protect);
router.use(restrictTo('admin', 'manager'));

router.get('/weekly-digest', getWeeklyManagerReport);
router.post('/weekly-digest/send', sendWeeklyManagerEmail);
router.get('/weekly-digest/pdf', downloadWeeklyReportPDF);

// Payroll routes
router.get('/payroll-preview', restrictTo('admin', 'manager'), getPayrollPreview);
router.post('/payroll-sync', restrictTo('admin'), runPayrollSync);

export default router;
