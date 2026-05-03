import { Router } from 'express';
import {
  getAllPersons,
  getPersonById,
  createPerson,
  updatePerson,
  deactivatePerson,
  reactivatePerson,
  bulkImportPersons,
  csvUpload,
  exportPersonsCSV,
  exportPersonData
} from './people.controller.js';

import { protect, restrictTo } from '../../middlewares/auth.middleware.js';
import { bulkImportLimiter } from '../../middlewares/rateLimit.js';

const router = Router();

/**
 * All People routes require authentication
 */
router.use(protect);

/**
 * =========================
 * Collection-level routes
 * =========================
 */

/**
 * GET /api/v1/persons
 * Advanced search, filtering, pagination
 */
router.get('/', getAllPersons);

/**
 * POST /api/v1/persons
 * Create a new person
 * Authority enforced by DB (RLS) + API RBAC
 */
router.post(
  '/',
  restrictTo('admin', 'manager'),
  createPerson
);

/**
 * =========================
 * CSV Operations
 * =========================
 */

/**
 * GET /api/v1/persons/export
 * Export persons to CSV
 * Restricted to admin and manager
 */
router.get('/export', restrictTo('admin', 'manager'), exportPersonsCSV);

/**
 * POST /api/v1/persons/bulk-import
 * Bulk CSV import
 * Authority enforced by DB (RLS) + API RBAC
 */
router.post(
  '/bulk-import',
  bulkImportLimiter,
  restrictTo('admin', 'manager'),
  csvUpload.single('file'),
  bulkImportPersons
);

/**
 * =========================
 * Individual person routes
 * =========================
 */

/**
 * GET /api/v1/persons/:id/export
 * GDPR Data Export - Export all personal data for a specific person
 * Accessible by admin or the person themselves
 */
router.get('/:id/export', exportPersonData);

/**
 * GET /api/v1/persons/:id
 * Fetch single person
 */
router.get('/:id', getPersonById);

/**
 * PATCH /api/v1/persons/:id
 * Update person
 * Authority enforced by DB (RLS) + API RBAC
 */
router.patch(
  '/:id',
  restrictTo('admin', 'manager'),
  updatePerson
);

/**
 * PATCH /api/v1/persons/:id/deactivate
 * Soft-delete (status → Inactive)
 * Authority enforced by DB (RLS) + API RBAC
 */
router.patch(
  '/:id/deactivate',
  restrictTo('admin', 'manager'),
  deactivatePerson
);

/**
 * PATCH /api/v1/persons/:id/reactivate
 * Reactivate person
 * Authority enforced by DB (RLS) + API RBAC
 */
router.patch(
  '/:id/reactivate',
  restrictTo('admin', 'manager'),
  reactivatePerson
);

export default router;
