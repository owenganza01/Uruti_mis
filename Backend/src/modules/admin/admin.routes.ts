import { Router } from 'express';
import { getAllUsers, createUser, updateUser, deleteUser, getPendingSignups, approveSignup, rejectSignup } from './admin.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';
import { escalationService } from '../notifications/escalation.service.js';
import { getAllAuditLogs } from './audit.controller.js';
import { getSystemConfig, updateSystemConfig } from './config.controller.js';
import { getSystemHealth } from './health.controller.js';

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Admin-only operations
 */

const router = Router();

// All admin routes require authentication
router.use(protect);

/**
 * @swagger
 * /api/v1/admin/users:
 *   get:
 *     summary: Get all users (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all users retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AdminUserListItem'
 *       403:
 *         description: Forbidden - Admin access required
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *   post:
 *     summary: Create a new user (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - firstName
 *               - lastName
 *               - role
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Gmail or other email address for the new user
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phone:
 *                 type: string
 *                 nullable: true
 *               role:
 *                 type: string
 *                 enum: [admin, manager]
 *               status:
 *                 type: string
 *                 enum: [Active, Inactive]
 *                 default: Active
 *     responses:
 *       201:
 *         description: User created successfully, welcome email sent
 *       400:
 *         description: Invalid input or email already exists
 *       403:
 *         description: Forbidden - Admin access required
 */
router.get('/users', restrictTo('admin'), getAllUsers);
router.post('/users', restrictTo('admin'), createUser);

/**
 * @swagger
 * /api/v1/admin/audit-logs:
 *   get:
 *     summary: View system audit logs (Admin/Manager only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: entity_type
 *         schema:
 *           type: string
 *         description: Filter by entity type (e.g., persons, projects)
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *           enum: [CREATE, UPDATE, DELETE]
 *         description: Filter by action type
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Audit logs retrieved successfully
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.get('/audit-logs', restrictTo('admin', 'manager'), getAllAuditLogs);

/**
 * @swagger
 * /api/v1/admin/users/{userId}:
 *   put:
 *     summary: Update a user's role or status (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [admin, manager]
 *               status:
 *                 type: string
 *                 enum: [Active, Inactive]
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phone:
 *                 type: string
 *     responses:
 *       200:
 *         description: User updated successfully
 *       404:
 *         description: User not found
 *       403:
 *         description: Forbidden - Admin access required
 *   delete:
 *     summary: Delete a user (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       400:
 *         description: Cannot delete last admin
 *       404:
 *         description: User not found
 *       403:
 *         description: Forbidden - Admin access required
 */
router.put('/users/:userId', restrictTo('admin'), updateUser);
router.delete('/users/:userId', restrictTo('admin'), deleteUser);

/**
 * @swagger
 * components:
 *   schemas:
 *     AdminUserListItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         email:
 *           type: string
 *           format: email
 *         role:
 *           type: string
 *           enum: [admin, manager, user]
 *         last_login:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         created_at:
 *           type: string
 *           format: date-time
 *         first_name:
 *           type: string
 *         last_name:
 *           type: string
 *         phone:
 *           type: string
 *           nullable: true
 *         status:
 *           type: string
 *           enum: [Active, Inactive]
 *         onboarding_date:
 *           type: string
 *           format: date
 *           nullable: true
 */

/**
 * @swagger
 * /api/v1/admin/trigger-escalations:
 *   post:
 *     summary: Manually trigger time log escalation check (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Escalation check triggered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 result:
 *                   type: object
 *                   properties:
 *                     escalated:
 *                       type: number
 *                     total:
 *                       type: number
 *       403:
 *         description: Forbidden - Admin access required
 */
router.post('/trigger-escalations', restrictTo('admin'), async (req, res, next) => {
  try {
    const result = await escalationService.processEscalations();
    res.json({ 
      success: true, 
      message: 'Escalation check triggered manually.',
      result 
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/admin/config:
 *   get:
 *     summary: Get system configuration (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System configuration retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *       403:
 *         description: Forbidden - Admin access required
 *   put:
 *     summary: Update system configuration (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               general:
 *                 type: object
 *                 properties:
 *                   companyName:
 *                     type: string
 *                   supportEmail:
 *                     type: string
 *               timeTracking:
 *                 type: object
 *                 properties:
 *                   maxRetroactiveDays:
 *                     type: number
 *                   minHoursPerDay:
 *                     type: number
 *                   maxHoursPerDay:
 *                     type: number
 *                   workingDaysPerWeek:
 *                     type: number
 *               ui:
 *                 type: object
 *                 properties:
 *                   departments:
 *                     type: array
 *                     items:
 *                       type: string
 *                   jobTitles:
 *                     type: array
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Configuration updated successfully
 *       403:
 *         description: Forbidden - Admin access required
 */
router.get('/config', restrictTo('admin'), getSystemConfig);
router.put('/config', restrictTo('admin'), updateSystemConfig);

/**
 * @swagger
 * /api/v1/admin/health:
 *   get:
 *     summary: Get system integration health status (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System health status retrieved successfully
 *       403:
 *         description: Forbidden - Admin access required
 */
router.get('/health', restrictTo('admin'), getSystemHealth);

/**
 * @swagger
 * /api/v1/admin/signups/pending:
 *   get:
 *     summary: Get all pending signups (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of pending signups
 *       403:
 *         description: Forbidden - Admin access required
 */
router.get('/signups/pending', restrictTo('admin'), getPendingSignups);

/**
 * @swagger
 * /api/v1/admin/signups/{signupId}/approve:
 *   post:
 *     summary: Approve a pending signup (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: signupId
 *         required: true
 *         schema:
 *           type: string
 *         description: Signup ID
 *     responses:
 *       200:
 *         description: Signup approved successfully
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Signup not found
 */
router.post('/signups/:signupId/approve', restrictTo('admin'), approveSignup);

/**
 * @swagger
 * /api/v1/admin/signups/{signupId}/reject:
 *   post:
 *     summary: Reject a pending signup (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: signupId
 *         required: true
 *         schema:
 *           type: string
 *         description: Signup ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rejectionReason:
 *                 type: string
 *                 description: Reason for rejection
 *     responses:
 *       200:
 *         description: Signup rejected successfully
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Signup not found
 */
router.post('/signups/:signupId/reject', restrictTo('admin'), rejectSignup);

export default router;
