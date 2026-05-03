import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';
import { AppError } from '../../utils/AppError.js';
import { sendNotification } from './notification.service.js';

/**
 * Get notifications for the current user
 */
export const getMyNotifications = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { limit = '10', unreadOnly = 'false' } = req.query;

    const result = await withDbContext({ personId }, async (tx) => {
      let query = `
        SELECT * FROM notifications 
        WHERE recipient_id = $1
      `;
      const params: any[] = [personId];

      if (unreadOnly === 'true') {
        query += ` AND is_read = false`;
      }

      query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
      params.push(parseInt(limit as string));

      const notifications = await tx.query(query, params);
      
      const countRes = await tx.query(
        `SELECT COUNT(*) as count FROM notifications WHERE recipient_id = $1 AND is_read = false`,
        [personId]
      );

      return {
        items: notifications.rows,
        unreadCount: parseInt(countRes.rows[0].count)
      };
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * Mark a single notification as read
 */
export const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { id } = req.params;

    await withDbContext({ personId }, async (tx) => {
      await tx.query(
        `UPDATE notifications SET is_read = true WHERE id = $1 AND recipient_id = $2`,
        [id, personId]
      );
    });

    res.json({ success: true, message: 'Marked as read' });
  } catch (err) {
    next(err);
  }
};

/**
 * Mark all notifications as read
 */
export const markAllAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;

    await withDbContext({ personId }, async (tx) => {
      await tx.query(
        `UPDATE notifications SET is_read = true WHERE recipient_id = $1`,
        [personId]
      );
    });

    res.json({ success: true, message: 'All marked as read' });
  } catch (err) {
    next(err);
  }
};

/**
 * Test endpoint to create sample notifications
 * POST /api/v1/notifications/test
 */
export const createTestNotification = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;

    // Create test notifications of different types
    await sendNotification({
      recipientId: personId,
      title: '✅ Test Success Notification',
      message: 'This is a test success notification. Everything is working!',
      type: 'success',
      link: '/dashboard'
    });

    await sendNotification({
      recipientId: personId,
      title: 'ℹ️ Test Info Notification',
      message: 'This is an informational test notification.',
      type: 'info',
      link: '/projects'
    });

    await sendNotification({
      recipientId: personId,
      title: '⚠️ Test Warning Notification',
      message: 'This is a test warning notification. Please review.',
      type: 'warning',
      link: '/timelogs'
    });

    await sendNotification({
      recipientId: personId,
      title: '🚨 Test Error Notification',
      message: 'This is a test error notification. Action required!',
      type: 'error',
      link: '/settings'
    });

    res.json({ 
      success: true, 
      message: '4 test notifications created successfully',
      note: 'These notifications appear ONLY in the web app, not Slack'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin-only: Send broadcast notification to all users with a specific role
 * POST /api/v1/notifications/broadcast
 */
export const sendBroadcastNotification = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { targetRole, title, message, type = 'info', link } = req.body;

    // Validate input
    if (!targetRole || !title || !message) {
      return next(new AppError('Please provide targetRole, title, and message', 400));
    }

    // Validate role is valid
    const validRoles = ['admin', 'manager', 'auditor', 'user'];
    if (!validRoles.includes(targetRole)) {
      return next(new AppError(`Invalid role. Must be one of: ${validRoles.join(', ')}`, 400));
    }

    // Validate notification type
    const validTypes = ['info', 'success', 'warning', 'error'];
    if (type && !validTypes.includes(type)) {
      return next(new AppError(`Invalid type. Must be one of: ${validTypes.join(', ')}`, 400));
    }

    const result = await withDbContext({ personId }, async (tx) => {
      // Get all users with the target role
      const usersRes = await tx.query(
        `SELECT p.id as person_id 
         FROM users u 
         JOIN persons p ON u.person_id = p.id 
         WHERE u.role = $1 AND p.status = 'Active'`,
        [targetRole]
      );

      if (usersRes.rows.length === 0) {
        return {
          recipientCount: 0,
          message: `No active users found with role: ${targetRole}`
        };
      }

      // Create notification for each user
      let createdCount = 0;
      for (const user of usersRes.rows) {
        await sendNotification({
          recipientId: user.person_id,
          title,
          message,
          type: (type as 'info' | 'success' | 'warning' | 'error') || 'info',
          link: link || undefined
        });
        createdCount++;
      }

      return {
        recipientCount: createdCount,
        targetRole,
        title,
        message
      };
    });

    res.json({
      success: true,
      message: `Broadcast notification sent to ${result.recipientCount} user(s) with role '${targetRole}'`,
      data: {
        recipientCount: result.recipientCount,
        targetRole: result.targetRole,
        notificationTitle: result.title,
        notificationMessage: result.message
      }
    });
  } catch (err) {
    next(err);
  }
};
