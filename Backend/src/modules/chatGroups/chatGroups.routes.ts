import { Router } from 'express';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';
import * as chatGroupsController from './chatGroups.controller.js';

const router = Router();

// All routes require authentication
router.use(protect);

/**
 * Group Management Routes (Manager/Admin only)
 */
// Create a new group
router.post(
  '/',
  restrictTo('manager', 'admin'),
  chatGroupsController.createGroup
);

// Add member to group
router.post(
  '/:groupId/members',
  restrictTo('manager', 'admin'),
  chatGroupsController.addMember
);

// Remove member from group
router.delete(
  '/:groupId/members',
  restrictTo('manager', 'admin'),
  chatGroupsController.removeMember
);

/**
 * Group Viewing Routes (All authenticated users)
 */
// Get all groups for current user
router.get('/', chatGroupsController.getUserGroups);

// Get group details with members
router.get('/:groupId', chatGroupsController.getGroupDetails);

/**
 * Messaging Routes (Group members only)
 */
// Send message to group
router.post(
  '/:groupId/messages',
  chatGroupsController.sendGroupMessage
);

// Get group messages
router.get(
  '/:groupId/messages',
  chatGroupsController.getGroupMessages
);

// Mark message as read
router.post(
  '/messages/:messageId/read',
  chatGroupsController.markMessageAsRead
);

export default router;
