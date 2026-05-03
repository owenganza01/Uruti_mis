import { Router } from 'express';
import { login, signup, logout, refresh, forgotPassword, resetPassword, loginMFA } from './auth.controller.js';
import { initiateSSO, ssoCallback } from './sso.controller.js';
import { protect } from '../../middlewares/auth.middleware.js';
import { authLimiter, sensitiveOpsLimiter } from '../../middlewares/rateLimit.js';

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication endpoints
 */

const router = Router();

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Login to the system
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: password123
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 token:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       401:
 *         description: Incorrect email or password
 *       400:
 *         description: Email and password required
 */
router.post('/login', authLimiter, login);

/**
 * @swagger
 * /api/v1/auth/signup:
 *   post:
 *     summary: Create a new account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - firstName
 *               - lastName
 *               - email
 *               - password
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: John
 *               lastName:
 *                 type: string
 *                 example: Doe
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: SecurePass123
 *               role:
 *                 type: string
 *                 enum: [intern, employee, contractor]
 *                 example: intern
 *     responses:
 *       201:
 *         description: Account created successfully
 *       400:
 *         description: Invalid input or password too short
 *       409:
 *         description: Email already exists
 */
router.post('/signup', authLimiter, signup);

/**
 * @swagger
 * /api/v1/auth/mfa-login:
 *   post:
 *     summary: Login with MFA token
 *     tags: [Auth]
 */
router.post('/mfa-login', authLimiter, loginMFA);

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Logout from the system
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logout successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Unauthorized
 */
router.post('/logout', protect, logout);

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     summary: Refresh access token using refresh token cookie
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: New access token issued
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 token:
 *                   type: string
 *       401:
 *         description: Invalid or missing refresh token
 */
router.post('/refresh', refresh);

/**
 * @swagger
 * /api/v1/auth/forgot-password:
 *   post:
 *     summary: Request a password reset link
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *     responses:
 *       200:
 *         description: Reset link sent (or simulated success for security)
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
 *         description: Email is required
 */
router.post('/forgot-password', sensitiveOpsLimiter, forgotPassword);

/**
 * @swagger
 * /api/v1/auth/reset-password:
 *   post:
 *     summary: Reset password using token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - newPassword
 *             properties:
 *               token:
 *                 type: string
 *                 example: a1b2c3d4e5f6...
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: NewSecurePassword123
 *     responses:
 *       200:
 *         description: Password successfully updated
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
 *         description: Token is invalid or has expired
 */
router.post('/reset-password', sensitiveOpsLimiter, resetPassword);

/**
 * @swagger
 * /api/v1/auth/sso:
 *   get:
 *     summary: Initiate SSO login
 *     tags: [Auth]
 *     description: Redirects user to Okta Identity Provider for authentication
 *     responses:
 *       302:
 *         description: Redirect to Okta login page
 */
router.get('/sso', initiateSSO);

/**
 * @swagger
 * /api/v1/auth/sso/callback:
 *   get:
 *     summary: SSO callback endpoint
 *     tags: [Auth]
 *     description: Handles the authorization code from Okta and issues app tokens
 *     parameters:
 *       - in: query
 *         name: code
 *         schema:
 *           type: string
 *         required: true
 *         description: Authorization code from Okta
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: CSRF protection state parameter
 *     responses:
 *       302:
 *         description: Redirect to frontend with token
 */
router.get('/sso/callback', ssoCallback);

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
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
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 */

export default router;