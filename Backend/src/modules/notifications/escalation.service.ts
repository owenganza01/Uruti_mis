import { pool } from '../../config/db.js';
import { sendNotification } from './notification.service.js';
import { systemConfig } from '../../services/config/config.service.js';
import { logger } from '../../utils/logger.js';

export const escalationService = {
  /**
   * Identifies unapproved time logs older than configured threshold
   * and notifies the supervisor's manager.
   */
  async processEscalations() {
    // Silent - runs as background job
    
    // Get dynamic threshold from config
    const { escalationThresholdDays } = systemConfig.get().timeTracking;
    
    try {
      const query = `
        SELECT 
          tl.id as log_id,
          tl.description,
          tl.hours,
          tl.date,
          worker.first_name || ' ' || worker.last_name as worker_name,
          supervisor.id as supervisor_id,
          supervisor.first_name || ' ' || supervisor.last_name as supervisor_name,
          escalation_mgr.id as manager_to_notify_id,
          escalation_mgr.email as manager_to_notify_email,
          escalation_mgr.first_name as manager_first_name,
          p.name as project_name
        FROM time_logs tl
        JOIN persons worker ON tl.person_id = worker.id
        JOIN projects p ON tl.project_id = p.id
        JOIN assignments a1 ON worker.id = a1.person_id AND a1.status = 'Active'
        JOIN persons supervisor ON a1.supervisor_id = supervisor.id
        LEFT JOIN assignments a2 ON supervisor.id = a2.person_id AND a2.status = 'Active'
        LEFT JOIN persons escalation_mgr ON a2.supervisor_id = escalation_mgr.id
        WHERE 
          tl.approved = false 
          AND tl.created_at < NOW() - ($1 * INTERVAL '1 day')
          AND tl.created_at > NOW() - INTERVAL '30 days'
      `;

      const { rows } = await pool.query(query, [escalationThresholdDays]);

      if (rows.length === 0) {
        // No logs to escalate - silent
        return { escalated: 0 };
      }

      let escalatedCount = 0;

      for (const row of rows) {
        // Skip if there's no higher-level manager to escalate to
        if (!row.manager_to_notify_id) {
          logger.warn({ logId: row.log_id, supervisor: row.supervisor_name }, 'Cannot escalate: No higher manager');
          continue;
        }

        try {
          // Send In-App Notification to the Higher Manager
          await sendNotification({
            recipientId: row.manager_to_notify_id,
            title: '🚨 Escalation: Unapproved Time Log',
            message: `${row.worker_name}'s log for "${row.project_name}" has been pending for over ${escalationThresholdDays} days.`,
            type: 'warning',
            link: '/timelogs'
          });

          logger.info({ logId: row.log_id, manager: row.manager_to_notify_email }, 'Time log escalated');
          escalatedCount++;

          // Optional: Send email notification
          // This would require implementing email template for escalations
          // await emailService.sendEscalationEmail({ ... });

        } catch (notificationErr) {
          logger.error({ logId: row.log_id, error: notificationErr }, 'Failed to escalate log');
        }
      }

      // Silent summary - only log if escalations occurred
      if (escalatedCount > 0) {
        logger.info({ escalatedCount, total: rows.length }, 'Escalation check complete');
      }
      return { escalated: escalatedCount, total: rows.length };

    } catch (error) {
      logger.error({ error }, 'Error during escalation process');
      throw error;
    }
  }
};
