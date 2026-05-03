import { Router } from 'express';
import { getAllProjects, getProjectById, createProject, getMyProjects, syncGitHubStatus } from './projects.controller.js';
import { 
  allocatePersonToProject, 
  getProjectAllocations, 
  getPersonAllocations,
  updateAllocation,
  deleteAllocation,
  getAllocationTimeline
} from './project_assignments.controller.js';
import {
  getMilestonesByProject,
  getMilestoneById,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  getMilestoneStats
} from './milestones.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

/**
 * @swagger
 * tags:
 *   name: Projects
 *   description: Project management and resource allocation
 */

const router = Router();
router.use(protect);

/**
 * @swagger
 * /api/v1/projects:
 *   get:
 *     summary: Get all projects
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all projects
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Project'
 *       401:
 *         description: Unauthorized
 */
router.get('/', getAllProjects);

/**
 * @swagger
 * /api/v1/projects/my-projects:
 *   get:
 *     summary: Get projects assigned to the current user
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of user's projects
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Project'
 *       401:
 *         description: Unauthorized
 */
router.get('/my-projects', getMyProjects);

/**
 * @swagger
 * /api/v1/projects/timeline:
 *   get:
 *     summary: Get allocation timeline for capacity planning
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Timeline data for all active allocations
 *       401:
 *         description: Unauthorized
 */
router.get('/timeline', restrictTo('admin', 'manager'), getAllocationTimeline);

/**
 * @swagger
 * /api/v1/projects/person/{personId}/allocations:
 *   get:
 *     summary: Get all project allocations for a specific person
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: personId
 *         required: true
 *         schema:
 *           type: string
 *         description: Person ID
 *     responses:
 *       200:
 *         description: List of person's allocations
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Allocation'
 *       401:
 *         description: Unauthorized
 */
router.get('/person/:personId/allocations', getPersonAllocations);

/**
 * @swagger
 * /api/v1/projects:
 *   post:
 *     summary: Create a new project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProject'
 *     responses:
 *       201:
 *         description: Project created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Project'
 *       400:
 *         description: Invalid request body
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.post('/', restrictTo('admin', 'manager'), createProject);

/**
 * @swagger
 * /api/v1/projects/allocate:
 *   post:
 *     summary: Allocate a person to a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ProjectAllocation'
 *     responses:
 *       201:
 *         description: Person allocated successfully
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.post('/allocate', restrictTo('admin', 'manager'), allocatePersonToProject);

/**
 * @swagger
 * /api/v1/projects/{projectId}:
 *   get:
 *     summary: Get a specific project by ID
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Project details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Project'
 *       404:
 *         description: Project not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:projectId', getProjectById);

// Project allocation routes - parameterized routes
/**
 * @swagger
 * /api/v1/projects/{projectId}/allocations:
 *   get:
 *     summary: Get all allocations for a specific project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: List of allocations
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Allocation'
 *       401:
 *         description: Unauthorized
 */
router.get('/:projectId/allocations', getProjectAllocations);

/**
 * @swagger
 * /api/v1/projects/allocations/{id}:
 *   patch:
 *     summary: Update a project allocation
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Allocation ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateAllocation'
 *     responses:
 *       200:
 *         description: Allocation updated successfully
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.patch('/allocations/:id', restrictTo('admin', 'manager'), updateAllocation);

/**
 * @swagger
 * /api/v1/projects/allocations/{id}:
 *   delete:
 *     summary: Delete a project allocation
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Allocation ID
 *     responses:
 *       204:
 *         description: Allocation deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 *       404:
 *         description: Allocation not found
 */
router.delete('/allocations/:id', restrictTo('admin', 'manager'), deleteAllocation);

// Milestone routes
/**
 * @swagger
 * /api/v1/projects/{projectId}/milestones:
 *   get:
 *     summary: Get all milestones for a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: List of milestones
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Milestone'
 *       401:
 *         description: Unauthorized
 */
router.get('/:projectId/milestones', getMilestonesByProject);

/**
 * @swagger
 * /api/v1/projects/{projectId}/milestones/stats:
 *   get:
 *     summary: Get milestone statistics for a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Milestone statistics
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MilestoneStats'
 *       401:
 *         description: Unauthorized
 */
router.get('/:projectId/milestones/stats', getMilestoneStats);

/**
 * @swagger
 * /api/v1/projects/{projectId}/milestones:
 *   post:
 *     summary: Create a new milestone for a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateMilestone'
 *     responses:
 *       201:
 *         description: Milestone created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Milestone'
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 */
router.post('/:projectId/milestones', restrictTo('admin', 'manager'), createMilestone);

/**
 * @swagger
 * /api/v1/projects/milestones/{id}:
 *   get:
 *     summary: Get a specific milestone by ID
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Milestone ID
 *     responses:
 *       200:
 *         description: Milestone details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Milestone'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Milestone not found
 */
router.get('/milestones/:id', getMilestoneById);

/**
 * @swagger
 * /api/v1/projects/milestones/{id}:
 *   patch:
 *     summary: Update a milestone
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Milestone ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMilestone'
 *     responses:
 *       200:
 *         description: Milestone updated successfully
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 *       404:
 *         description: Milestone not found
 */
router.patch('/milestones/:id', restrictTo('admin', 'manager'), updateMilestone);

/**
 * @swagger
 * /api/v1/projects/milestones/{id}:
 *   delete:
 *     summary: Delete a milestone
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Milestone ID
 *     responses:
 *       204:
 *         description: Milestone deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin or Manager role required
 *       404:
 *         description: Milestone not found
 */
router.delete('/milestones/:id', restrictTo('admin', 'manager'), deleteMilestone);

/**
 * @swagger
 * components:
 *   schemas:
 *     Project:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         status:
 *           type: string
 *           enum: [Draft, Active, Completed, On Hold]
 *         start_date:
 *           type: string
 *           format: date
 *         end_date:
 *           type: string
 *           format: date
 *           nullable: true
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 *
 *     CreateProject:
 *       type: object
 *       required:
 *         - name
 *         - start_date
 *       properties:
 *         name:
 *           type: string
 *           example: "Website Redesign Project"
 *         description:
 *           type: string
 *           example: "Complete redesign of company website"
 *         status:
 *           type: string
 *           enum: [Draft, Active, Completed, On Hold]
 *           default: Draft
 *         start_date:
 *           type: string
 *           format: date
 *           example: "2026-02-20"
 *         end_date:
 *           type: string
 *           format: date
 *           example: "2026-06-30"
 *
 *     ProjectAllocation:
 *       type: object
 *       required:
 *         - project_id
 *         - person_id
 *         - role
 *       properties:
 *         project_id:
 *           type: string
 *           format: uuid
 *         person_id:
 *           type: string
 *           format: uuid
 *         role:
 *           type: string
 *           example: "Developer"
 *         allocation_percentage:
 *           type: number
 *           minimum: 0
 *           maximum: 100
 *           example: 50
 *         start_date:
 *           type: string
 *           format: date
 *         end_date:
 *           type: string
 *           format: date
 *           nullable: true
 *
 *     Allocation:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         project_id:
 *           type: string
 *           format: uuid
 *         person_id:
 *           type: string
 *           format: uuid
 *         role:
 *           type: string
 *         allocation_percentage:
 *           type: number
 *         start_date:
 *           type: string
 *           format: date
 *         end_date:
 *           type: string
 *           format: date
 *           nullable: true
 *         created_at:
 *           type: string
 *           format: date-time
 *
 *     UpdateAllocation:
 *       type: object
 *       properties:
 *         role:
 *           type: string
 *         allocation_percentage:
 *           type: number
 *           minimum: 0
 *           maximum: 100
 *         start_date:
 *           type: string
 *           format: date
 *         end_date:
 *           type: string
 *           format: date
 *
 *     Milestone:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         project_id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *         description:
 *           type: string
 *           nullable: true
 *         due_date:
 *           type: string
 *           format: date
 *         status:
 *           type: string
 *           enum: [Pending, In Progress, Completed, Delayed]
 *         completion_percentage:
 *           type: number
 *           minimum: 0
 *           maximum: 100
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 *
 *     CreateMilestone:
 *       type: object
 *       required:
 *         - name
 *         - due_date
 *       properties:
 *         name:
 *           type: string
 *           example: "Phase 1 - Design Complete"
 *         description:
 *           type: string
 *           example: "Complete all design mockups and wireframes"
 *         due_date:
 *           type: string
 *           format: date
 *           example: "2026-03-15"
 *         status:
 *           type: string
 *           enum: [Pending, In Progress, Completed, Delayed]
 *           default: Pending
 *         completion_percentage:
 *           type: number
 *           minimum: 0
 *           maximum: 100
 *           default: 0
 *
 *     UpdateMilestone:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *         description:
 *           type: string
 *         due_date:
 *           type: string
 *           format: date
 *         status:
 *           type: string
 *           enum: [Pending, In Progress, Completed, Delayed]
 *         completion_percentage:
 *           type: number
 *           minimum: 0
 *           maximum: 100
 *
 *     MilestoneStats:
 *       type: object
 *       properties:
 *         total:
 *           type: integer
 *         pending:
 *           type: integer
 *         in_progress:
 *           type: integer
 *         completed:
 *           type: integer
 *         delayed:
 *           type: integer
 *         overall_completion:
 *           type: number
 */

/**
 * @swagger
 * /api/v1/projects/{id}/github-sync:
 *   get:
 *     summary: Sync project with GitHub repository
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: GitHub sync status
 */
router.get('/:id/github-sync', protect, syncGitHubStatus);

export default router;
