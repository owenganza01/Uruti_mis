import { pool } from '../../config/db.js';
import { slackService } from '../../services/integrations/slack.service.js';

interface NotificationPayload {
  recipientId: string;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  link?: string;
  forwardToSlack?: boolean;
}

/**
 * Internal service to send notifications from other modules
 * 
 * By default, notifications are only sent to the web app (database).
 * To also send to Slack, explicitly set forwardToSlack: true
 */
export const sendNotification = async (payload: NotificationPayload) => {
  try {
    // 1. Save to Database (In-app notification - ALWAYS)
    await pool.query(
      `INSERT INTO notifications (recipient_id, title, message, type, link)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        payload.recipientId,
        payload.title,
        payload.message,
        payload.type || 'info',
        payload.link || null
      ]
    );

    // 2. Forward to Slack ONLY if explicitly requested
    // System notifications (escalations, assignments, etc.) stay in-app only
    if (payload.forwardToSlack === true) {
      await slackService.sendMessage(payload.message, payload.title);
    }
  } catch (error) {
    console.error('Failed to send notification:', error);
    // We do not throw here to prevent failing the main transaction of the caller
  }
};
