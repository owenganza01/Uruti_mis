import { Job } from 'bullmq';
import { emailService } from '../../email/email.service.js';
import { googleService } from '../../integrations/google.service.js';
import { slackService } from '../../integrations/slack.service.js';
import { pool } from '../../../config/db.js';
import { sendNotification } from '../../../modules/notifications/notification.service.js';
import { logger } from '../../../utils/logger.js';

/**
 * Onboarding Worker Processor
 * 
 * Handles all background tasks when a new person is created:
 * - Send welcome email
 * - Google Workspace provisioning
 * - Slack invitation
 * - Update person status
 * 
 * This runs asynchronously after the person is created in the database,
 * so that if any external service fails, it doesn't block the API response.
 */
export const onboardingProcessor = async (job: Job) => {
  const { personId, email, firstName, lastName, createdBy } = job.data;
  
  logger.info({ personId, email }, '🚀 Processing onboarding');

  try {
    // 1. Send Welcome Email
    logger.info({ email }, '📧 Sending welcome email...');
    await emailService.sendWelcomeEmail(email, firstName);
    logger.info({ email }, '✅ Welcome email sent');
  } catch (err: any) {
    logger.error({ email, err: err.message }, '❌ Welcome email failed');
    // Continue with other tasks even if email fails
  }

  // 2. Google Workspace Provisioning
  try {
    logger.info({ email }, '☁️ Provisioning Google Workspace account...');
    const googleAccount = await googleService.createWorkspaceUser(firstName, lastName, email);
    
    if (googleAccount) {
      logger.info({ email, googleEmail: googleAccount.primaryEmail }, '✅ Google Workspace account created');
      
      // Notify the admin/manager who created the person
      if (createdBy) {
        await sendNotification({
          recipientId: createdBy,
          title: 'Google Account Provisioned',
          message: `Account ${googleAccount.primaryEmail} created. Temp password: ${googleAccount.tempPassword}`,
          type: 'success'
        });
      }
    }
  } catch (err: any) {
    logger.error({ email, err: err.message }, '❌ Google Workspace provisioning failed');
    // Non-fatal error, continue with other tasks
  }

  // 3. Slack Invitation
  try {
    logger.info({ firstName, lastName }, '💬 Sending Slack invitation...');
    await slackService.sendMessage(
      `👋 Welcome new team member: ${firstName} ${lastName} (${email})!`,
      'New Hire'
    );
    logger.info('✅ Slack invitation sent');
  } catch (err: any) {
    logger.error({ err: err.message }, '❌ Slack invitation failed');
    // Non-fatal error
  }

  // 4. Ensure Person Status is Active (defensive check)
  try {
    await pool.query(
      "UPDATE persons SET status = 'Active' WHERE id = $1 AND status != 'Active'",
      [personId]
    );
  } catch (err: any) {
    logger.error({ personId, err: err.message }, '❌ Failed to update person status');
  }

  logger.info({ email }, '✅ Onboarding completed');
  
  return { 
    success: true, 
    personId, 
    email,
    completedAt: new Date().toISOString()
  };
};
