import { Router } from 'express';
import { createAssignment, getAllAssignments, updateAssignment, approveAssignment, rejectAssignment } from './assignments.controller.js';
import { authenticateToken, restrictTo } from '../../middlewares/auth.middleware.js';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// All routes restricted to admin and manager only
router.use(restrictTo('admin', 'manager'));

// GET /api/v1/assignments - Get all assignments
router.get('/', getAllAssignments);

// POST /api/v1/assignments - Create new assignment
router.post('/', createAssignment);

// PATCH /api/v1/assignments/:id - Update assignment
router.patch('/:id', updateAssignment);

// PATCH /api/v1/assignments/:id/approve - Approve a pending assignment
// Implements FR-PA-004: Multi-level approval workflows
router.patch('/:id/approve', approveAssignment);

// PATCH /api/v1/assignments/:id/reject - Reject a pending assignment
// Implements FR-PA-004: Multi-level approval workflows
router.patch('/:id/reject', rejectAssignment);

export default router;
