import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import * as aiController from './ai.controller.js';

const router = Router();

/**
 * AI Command Center Routes
 * All routes require authentication
 */

/**
 * OLD ENDPOINTS (Frontend Still Uses These)
 */

/**
 * POST /api/v1/ai/command
 * Process natural language command and generate SQL query
 * Body: { query: string }
 */
router.post('/command', protect, aiController.handleCommand);

/**
 * POST /api/v1/ai/available-people
 * Find people with availability (allocation < 100%)
 */
router.post('/available-people', protect, aiController.getAvailablePeople);

/**
 * POST /api/v1/ai/risk-projects
 * Find projects at risk (overdue or behind on milestones)
 */
router.post('/risk-projects', protect, aiController.getRiskProjects);

/**
 * POST /api/v1/ai/project-health
 * Calculate project health scores
 * Body: { projectId: string }
 */
router.post('/project-health', protect, aiController.getProjectHealth);

/**
 * NEW ENDPOINTS (Enhanced Features)
 */

/**
 * POST /api/v1/ai/process-form-command
 * Process natural language command to extract form data
 * Body: { command: string }
 * Examples:
 * - "Add person John Doe john@email.com"
 * - "Create project Website Redesign budget 50000"
 */
router.post('/process-form-command', protect, aiController.processFormCommand);

/**
 * GET /api/v1/ai/predictive-insights
 * Get predictive insights about burnout risk and deadline risk
 */
router.get('/predictive-insights', protect, aiController.getPredictiveInsights);

export default router;
