import { Router } from 'express';
import { 
  sendMessage, 
  getConversations, 
  getMessages, 
  getUnreadCount,
  deleteMessage,
  searchConversations,
  getConversationsByCategory,
  togglePinConversation,
  toggleArchiveConversation,
  getConversationUnreadCounts,
  markConversationAsRead,
  updateMessageReadStatus,
  getAvailableUsers
} from './messages.controller.js';
import { protect } from '../../middlewares/auth.middleware.js';
import {
  validateSendMessage,
  validateGetMessages,
  validateDeleteMessage
} from './messages.validations.js';

const router = Router();

// All routes require authentication
router.use(protect);

/**
 * @swagger
 * /api/v1/messages/send:
 *   post:
 *     summary: Send a direct message to a user
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - recipientId
 *               - content
 *             properties:
 *               recipientId:
 *                 type: string
 *                 format: uuid
 *               content:
 *                 type: string
 *                 minLength: 1
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Missing or invalid fields
 *       404:
 *         description: Recipient not found
 */
router.post('/send', validateSendMessage, sendMessage);

/**
 * @swagger
 * /api/v1/messages/conversations:
 *   get:
 *     summary: Get all conversations for the current user
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of conversations
 */
router.get('/conversations', getConversations);

/**
 * @swagger
 * /api/v1/messages/{otherId}:
 *   get:
 *     summary: Get messages with a specific user
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: otherId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *     responses:
 *       200:
 *         description: Messages retrieved and marked as read
 */
router.get('/:otherId', validateGetMessages, getMessages);

/**
 * @swagger
 * /api/v1/messages/unread/count:
 *   get:
 *     summary: Get count of unread messages
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread message count
 */
router.get('/unread/count', getUnreadCount);

/**
 * @swagger
 * /api/v1/messages/{messageId}:
 *   delete:
 *     summary: Delete a message (soft delete)
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Message deleted successfully
 *       403:
 *         description: Unauthorized to delete this message
 *       404:
 *         description: Message not found
 */
router.delete('/:messageId', validateDeleteMessage, deleteMessage);

/**
 * Search conversations and messages
 */
router.get('/search/conversations', searchConversations);

/**
 * Get conversations by category (direct_messages, archived, pinned)
 */
router.get('/category/:category', getConversationsByCategory);

/**
 * Pin/unpin a conversation
 */
router.patch('/:conversationId/pin', togglePinConversation);

/**
 * Archive/unarchive a conversation
 */
router.patch('/:conversationId/archive', toggleArchiveConversation);

/**
 * Get unread count for each conversation
 */
router.get('/unread/counts', getConversationUnreadCounts);

/**
 * Mark conversation as read
 */
router.patch('/:conversationId/read', markConversationAsRead);

/**
 * Update read status for multiple messages
 */
router.patch('/read/status', updateMessageReadStatus);

/**
 * Get available users to start new conversations
 */
router.get('/users/available', getAvailableUsers);

export default router;
