import { Router } from 'express';
import { approve, create, getMyLogs, getPendingApprovals, reject, update } from '../controllers/timeLogsController.js';
import { protect, restrictTo } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * Get user's own time logs
 * Authority enforced by DB (RLS)
 */
router.get(
  '/',
  protect,
  getMyLogs
);

/**
 * Get pending approvals for manager
 * Manager only
 */
router.get(
  '/pending',
  protect,
  restrictTo('admin', 'manager'),
  getPendingApprovals
);

/**
 * Employee creates a time log
 * Authority enforced by DB (RLS + triggers)
 */
router.post(
  '/',
  protect,
  create
);

/**
 * Manager approves a time log
 * Authority enforced by DB (RLS + triggers)
 */
router.patch(
  '/:id/approve',
  protect,
  restrictTo('admin', 'manager'),
  approve
);

/** * Employee edits an unapproved time log
 * Implements FR-TA-006: Time log editing with audit trail
 */
router.patch(
  '/:id',
  protect,
  update
);

/** * Manager rejects a time log
 * Authority enforced by DB (RLS + triggers)
 */
router.patch(
  '/:id/reject',
  protect,
  restrictTo('admin', 'manager'),
  reject
);

export default router;
