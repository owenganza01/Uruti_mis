import { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { sendNotification } from '../notifications/notification.service.js';

/**
 * Send a direct message to another user
 */
export const sendMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const senderId = req.user!.id;
    const { recipientId, content } = req.body;

    // Validation
    if (!recipientId || !content) {
      return next(new AppError('Recipient ID and content are required', 400));
    }

    if (!content.trim()) {
      return next(new AppError('Message content cannot be empty', 400));
    }

    // Prevent self-messaging
    if (senderId === recipientId) {
      return next(new AppError('Cannot send message to yourself', 400));
    }

    // Verify recipient exists
    const recipientCheck = await pool.query('SELECT id, email FROM users WHERE id = $1', [recipientId]);
    if (recipientCheck.rows.length === 0) {
      return next(new AppError('Recipient user not found', 404));
    }

    const recipient = recipientCheck.rows[0];

    // Get sender info for notification
    const senderInfo = await pool.query('SELECT u.email, p.first_name, p.last_name FROM users u JOIN persons p ON u.person_id = p.id WHERE u.id = $1', [senderId]);
    const sender = senderInfo.rows[0];

    // Create or get conversation
    const userA = senderId < recipientId ? senderId : recipientId;
    const userB = senderId < recipientId ? recipientId : senderId;

    const conversationCheck = await pool.query(
      'SELECT id FROM conversations WHERE user_a_id = $1 AND user_b_id = $2',
      [userA, userB]
    );

    let conversationId = conversationCheck.rows[0]?.id;

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // If no conversation exists, create one
      if (!conversationId) {
        const createConv = await client.query(
          `INSERT INTO conversations (user_a_id, user_b_id) VALUES ($1, $2) RETURNING id`,
          [userA, userB]
        );
        conversationId = createConv.rows[0].id;
      }

      // Insert message
      const messageResult = await client.query(
        `INSERT INTO messages (sender_id, recipient_id, content) 
         VALUES ($1, $2, $3) RETURNING id, created_at`,
        [senderId, recipientId, content.trim()]
      );

      const messageId = messageResult.rows[0].id;
      const createdAt = messageResult.rows[0].created_at;

      // Update conversation
      await client.query(
        `UPDATE conversations SET last_message_id = $1, last_message_at = $2 WHERE id = $3`,
        [messageId, createdAt, conversationId]
      );

      await client.query('COMMIT');

      // Send notification to recipient
      await sendNotification({
        recipientId,
        title: `New message from ${sender.first_name} ${sender.last_name}`,
        message: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
        type: 'info',
        link: `/messages/${senderId}` // Link to conversation
      });

      res.status(201).json({
        success: true,
        data: {
          id: messageId,
          conversationId,
          senderId,
          recipientId,
          content,
          createdAt
        }
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
};

/**
 * Get all conversations for the current user
 */
export const getConversations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const result = await pool.query(
      `SELECT 
        c.id,
        CASE 
          WHEN c.user_a_id = $1 THEN c.user_b_id
          ELSE c.user_a_id
        END as other_user_id,
        u.email,
        p.first_name,
        p.last_name,
        m.content as last_message,
        m.created_at as last_message_at,
        m.sender_id as last_message_sender_id,
        CASE 
          WHEN c.user_a_id = $1 THEN c.user_a_last_read_at
          ELSE c.user_b_last_read_at
        END as last_read_at
      FROM conversations c
      LEFT JOIN messages m ON c.last_message_id = m.id
      JOIN users u ON (CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END) = u.id
      JOIN persons p ON u.person_id = p.id
      WHERE c.user_a_id = $1 OR c.user_b_id = $1
      ORDER BY COALESCE(m.created_at, c.created_at) DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get messages for a specific conversation with another user
 */
export const getMessages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { otherId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // Validate otherId
    if (!otherId) {
      return next(new AppError('Other user ID is required', 400));
    }

    // Get messages from both directions
    const result = await pool.query(
      `SELECT 
        m.id,
        m.sender_id,
        m.recipient_id,
        m.content,
        m.is_read,
        m.created_at,
        p.first_name,
        p.last_name
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      JOIN persons p ON u.person_id = p.id
      WHERE (m.sender_id = $1 AND m.recipient_id = $2) 
         OR (m.sender_id = $2 AND m.recipient_id = $1)
      ORDER BY m.created_at DESC
      LIMIT $3 OFFSET $4`,
      [userId, otherId, limit, offset]
    );

    // Mark messages as read for the current user
    await pool.query(
      `UPDATE messages SET is_read = true WHERE recipient_id = $1 AND sender_id = $2`,
      [userId, otherId]
    );

    res.status(200).json({
      success: true,
      data: result.rows.reverse() // Return in ascending order
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get unread message count
 */
export const getUnreadCount = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const result = await pool.query(
      `SELECT COUNT(*) as unread_count FROM messages WHERE recipient_id = $1 AND is_read = false`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: {
        unreadCount: parseInt(result.rows[0].unread_count, 10)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a message (soft delete)
 */
export const deleteMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { messageId } = req.params;

    // Verify message belongs to the user
    const checkMessage = await pool.query(
      'SELECT id, sender_id FROM messages WHERE id = $1',
      [messageId]
    );

    if (checkMessage.rows.length === 0) {
      return next(new AppError('Message not found', 404));
    }

    if (checkMessage.rows[0].sender_id !== userId) {
      return next(new AppError('You can only delete your own messages', 403));
    }

    // Soft delete
    await pool.query(
      'UPDATE messages SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1',
      [messageId]
    );

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Search conversations and messages
 */
export const searchConversations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { query } = req.query;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return next(new AppError('Search query is required', 400));
    }

    const searchTerm = `%${query.toLowerCase()}%`;

    const result = await pool.query(
      `SELECT DISTINCT ON (c.id)
        c.id,
        CASE 
          WHEN c.user_a_id = $1 THEN c.user_b_id
          ELSE c.user_a_id
        END as other_user_id,
        u.email,
        p.first_name,
        p.last_name,
        m.content as last_message,
        m.created_at as last_message_at,
        m.sender_id as last_message_sender_id
      FROM conversations c
      JOIN messages m ON c.last_message_id = m.id
      JOIN users u ON (CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END) = u.id
      JOIN persons p ON u.person_id = p.id
      WHERE (c.user_a_id = $1 OR c.user_b_id = $1)
        AND (LOWER(CONCAT(p.first_name, ' ', p.last_name)) LIKE $2
             OR LOWER(u.email) LIKE $2
             OR LOWER(m.content) LIKE $2)
      ORDER BY c.id, m.created_at DESC`,
      [userId, searchTerm]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get conversations by category
 */
export const getConversationsByCategory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { category } = req.params;

    // Validate category
    const validCategories = ['direct_messages', 'archived', 'pinned'];
    if (!validCategories.includes(category)) {
      return next(new AppError('Invalid category', 400));
    }

    let query = `
      SELECT 
        c.id,
        CASE 
          WHEN c.user_a_id = $1 THEN c.user_b_id
          ELSE c.user_a_id
        END as other_user_id,
        u.email,
        p.first_name,
        p.last_name,
        m.content as last_message,
        m.created_at as last_message_at,
        m.sender_id as last_message_sender_id,
        c.is_pinned,
        c.is_archived
      FROM conversations c
      JOIN messages m ON c.last_message_id = m.id
      JOIN users u ON (CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END) = u.id
      JOIN persons p ON u.person_id = p.id
      WHERE c.user_a_id = $1 OR c.user_b_id = $1
    `;

    if (category === 'archived') {
      query += ' AND c.is_archived = true';
    } else if (category === 'pinned') {
      query += ' AND c.is_pinned = true';
    } else {
      query += ' AND c.is_archived = false';
    }

    query += ' ORDER BY m.created_at DESC';

    const result = await pool.query(query, [userId]);

    res.status(200).json({
      success: true,
      data: result.rows,
      category
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Pin/unpin a conversation
 */
export const togglePinConversation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    // Verify conversation exists and user is part of it
    const convCheck = await pool.query(
      'SELECT id, is_pinned FROM conversations WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)',
      [conversationId, userId]
    );

    if (convCheck.rows.length === 0) {
      return next(new AppError('Conversation not found', 404));
    }

    const newPinStatus = !convCheck.rows[0].is_pinned;

    const result = await pool.query(
      'UPDATE conversations SET is_pinned = $1 WHERE id = $2 RETURNING id, is_pinned',
      [newPinStatus, conversationId]
    );

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Archive/unarchive a conversation
 */
export const toggleArchiveConversation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    // Verify conversation exists and user is part of it
    const convCheck = await pool.query(
      'SELECT id, is_archived FROM conversations WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)',
      [conversationId, userId]
    );

    if (convCheck.rows.length === 0) {
      return next(new AppError('Conversation not found', 404));
    }

    const newArchiveStatus = !convCheck.rows[0].is_archived;

    const result = await pool.query(
      'UPDATE conversations SET is_archived = $1 WHERE id = $2 RETURNING id, is_archived',
      [newArchiveStatus, conversationId]
    );

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get unread count per conversation
 */
export const getConversationUnreadCounts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const result = await pool.query(
      `SELECT 
        c.id as conversation_id,
        COUNT(m.id) as unread_count
      FROM conversations c
      LEFT JOIN messages m ON (m.sender_id IN (
        CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END
      ) AND m.recipient_id = $1 AND m.is_read = false)
      WHERE c.user_a_id = $1 OR c.user_b_id = $1
      GROUP BY c.id`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark conversation as read
 */
export const markConversationAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    // Get the other user in this conversation
    const convResult = await pool.query(
      `SELECT 
        CASE WHEN user_a_id = $1 THEN user_b_id ELSE user_a_id END as other_user_id
      FROM conversations
      WHERE id = $2 AND (user_a_id = $1 OR user_b_id = $1)`,
      [userId, conversationId]
    );

    if (convResult.rows.length === 0) {
      return next(new AppError('Conversation not found', 404));
    }

    const otherUserId = convResult.rows[0].other_user_id;

    // Mark all messages from the other user as read
    await pool.query(
      `UPDATE messages SET is_read = true 
       WHERE sender_id = $1 AND recipient_id = $2`,
      [otherUserId, userId]
    );

    res.status(200).json({
      success: true,
      message: 'Conversation marked as read'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update message read status (for read receipts)
 */
export const updateMessageReadStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { messageIds } = req.body;

    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return next (new AppError('Message IDs array is required', 400));
    }

    // Mark messages as read for the current user
    const placeholders = messageIds.map((_, i) => `$${i + 2}`).join(',');
    await pool.query(
      `UPDATE messages SET is_read = true, read_at = CURRENT_TIMESTAMP 
       WHERE id IN (${placeholders}) AND recipient_id = $1`,
      [userId, ...messageIds]
    );

    res.status(200).json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get list of available users to start new conversations
 */
export const getAvailableUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { search } = req.query;

    let query = `
      SELECT 
        u.id,
        u.email,
        p.first_name,
        p.last_name,
        p.status,
        CASE 
          WHEN EXISTS (
            SELECT 1 FROM conversations c 
            WHERE (c.user_a_id = $1 AND c.user_b_id = u.id) 
               OR (c.user_a_id = u.id AND c.user_b_id = $1)
          ) THEN true 
          ELSE false 
        END as has_conversation
      FROM users u
      JOIN persons p ON u.person_id = p.id
      WHERE u.id != $1
    `;

    let params: any[] = [userId];

    if (search && typeof search === 'string' && search.trim().length > 0) {
      query += ` AND (LOWER(CONCAT(p.first_name, ' ', p.last_name)) LIKE $2 OR LOWER(u.email) LIKE $2)`;
      params.push(`%${search.toLowerCase()}%`);
    }

    query += ' ORDER BY p.first_name, p.last_name LIMIT 50';

    const result = await pool.query(query, params);

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    next(error);
  }
};
