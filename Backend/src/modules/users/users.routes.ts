import { Router } from 'express';
import { getMyProfile, changePassword, getPreferences, updatePreferences, getSupervisors } from './users.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User profile management
 */

const router = Router();

// All user routes require authentication
router.use(protect);

/**
 * @swagger
 * /api/v1/users/me:
 *   get:
 *     summary: Get authenticated user's profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *       404:
 *         description: User not found
 */
router.get('/me', getMyProfile);

/**
 * @swagger
 * /api/v1/users/change-password:
 *   post:
 *     summary: Change authenticated user's password
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 format: password
 *                 example: currentPassword123
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 example: newStrongPassword123
 *     responses:
 *       200:
 *         description: Password updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       400:
 *         description: Invalid request - Missing fields or password too short
 *       401:
 *         description: Current password is incorrect
 *       404:
 *         description: User not found
 */
router.post('/change-password', changePassword);

/**
 * @swagger
 * /api/v1/users/preferences:
 *   get:
 *     summary: Get authenticated user's preferences
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User preferences retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/UserPreferences'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *       404:
 *         description: User not found
 */
router.get('/preferences', getPreferences);

/**
 * @swagger
 * /api/v1/users/preferences:
 *   put:
 *     summary: Update authenticated user's preferences
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               theme:
 *                 type: string
 *                 enum: [light, dark, system]
 *                 example: dark
 *               language:
 *                 type: string
 *                 enum: [en, fr]
 *                 example: en
 *     responses:
 *       200:
 *         description: Preferences updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/UserPreferences'
 *       400:
 *         description: Invalid preference values
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.put('/preferences', updatePreferences);

/**
 * @swagger
 * /api/v1/users/supervisors:
 *   get:
 *     summary: Get all supervisors (managers and admins)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of supervisors retrieved successfully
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
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       userId:
 *                         type: string
 *                       email:
 *                         type: string
 *                       role:
 *                         type: string
 *                       firstName:
 *                         type: string
 *                       lastName:
 *                         type: string
 *                       phone:
 *                         type: string
 *                       status:
 *                         type: string
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.get('/supervisors', restrictTo('admin', 'manager'), getSupervisors);

/**
 * @swagger
 * components:
 *   schemas:
 *     UserProfile:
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
 *           enum: [admin, manager, user, auditor]
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         phone:
 *           type: string
 *           nullable: true
 *         address:
 *           type: string
 *           nullable: true
 *         education:
 *           type: string
 *           nullable: true
 *         portfolioUrl:
 *           type: string
 *           nullable: true
 *         status:
 *           type: string
 *           enum: [Active, Inactive]
 *         onboardingDate:
 *           type: string
 *           format: date
 *           nullable: true
 *         lastLogin:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *     UserPreferences:
 *       type: object
 *       properties:
 *         theme:
 *           type: string
 *           enum: [light, dark, system]
 *           default: system
 *         language:
 *           type: string
 *           enum: [en, fr]
 *           default: en
 */

export default router;
