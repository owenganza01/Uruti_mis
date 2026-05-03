import { Job } from 'bullmq';
import { emailService } from '../../email/email.service.js';
import { logger } from '../../../utils/logger.js';

/**
 * Notification Worker Processor
 * 
 * Handles all background email notifications:
 * - Assignment notifications
 * - Password reset emails
 * - Project updates
 * - System alerts
 * 
 * This decouples email sending from the API request-response cycle,
 * allowing for retries and better error handling.
 */
export const notificationProcessor = async (job: Job) => {
  const { type, to, subject, data } = job.data;

  logger.info({ type, to }, '📧 Processing notification');

  try {
    // Route to appropriate email template based on type
    switch (type) {
      case 'ASSIGNMENT':
        await emailService.sendAssignmentEmail(
          to,
          data.firstName,
          data.projectName,
          data.role
        );
        break;

      case 'RESET_PASSWORD':
        await emailService.sendPasswordResetEmail(
          to,
          data.firstName,
          data.token
        );
        break;

      case 'WELCOME':
        await emailService.sendWelcomeEmail(to, data.firstName);
        break;

      case 'PROJECT_UPDATE':
        // Future implementation
        logger.warn({ type }, '⚠️ Notification type not yet implemented');
        break;

      case 'GENERIC':
        // Generic email with custom subject and body
        if (subject && data.body) {
          // Would need to add a generic send method to emailService
          logger.warn('⚠️ Generic email sending not yet implemented');
        }
        break;

      default:
        logger.warn({ type }, '⚠️ Unknown notification type');
        return { success: false, error: 'Unknown notification type' };
    }

    logger.info({ type, to }, '✅ Notification sent');
    
    return { 
      success: true, 
      type,
      to,
      sentAt: new Date().toISOString()
    };
  } catch (err: any) {
    logger.error({ type, to, err: err.message }, '❌ Failed to send notification');
    throw err; // Re-throw to trigger BullMQ retry mechanism
  }
};
