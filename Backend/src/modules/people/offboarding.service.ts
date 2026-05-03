import { pool } from '../../config/db.js';
import { sendNotification } from '../notifications/notification.service.js';
import { slackService } from '../../services/integrations/slack.service.js';
import { logger } from '../../utils/logger.js';

export const offboardingService = {
  /**
   * Scans for people leaving in 7 days (Reminders) 
   * and people leaving today (Revocation)
   */
  async processOffboardingWorkflows() {
    // Silent - runs as background job
    
    try {
      // 1. Find people leaving exactly 7 days from now (Reminder Phase)
      const reminders = await pool.query(`
        SELECT p.id, p.first_name, p.last_name, p.offboarding_date, a.supervisor_id
        FROM persons p
        LEFT JOIN assignments a ON p.id = a.person_id AND a.status = 'Active'
        WHERE p.offboarding_date = CURRENT_DATE + INTERVAL '7 days'
        AND p.status = 'Active'
      `);

      for (const person of reminders.rows) {
        const msg = `Reminder: ${person.first_name} ${person.last_name} is scheduled to offboard on ${person.offboarding_date}. Please ensure knowledge transfer is complete.`;
        
        if (person.supervisor_id) {
          await sendNotification({
            recipientId: person.supervisor_id,
            title: 'Upcoming Offboarding',
            message: msg,
            type: 'warning'
          });
        }
        await slackService.sendMessage(msg, 'HR Offboarding Alert');
      }

      // 2. Find people leaving today (Action Phase)
      const offboardToday = await pool.query(`
        SELECT id, first_name, last_name FROM persons 
        WHERE offboarding_date <= CURRENT_DATE 
        AND status = 'Active'
      `);

      for (const person of offboardToday.rows) {
        // A. Mark as Inactive
        await pool.query("UPDATE persons SET status = 'Inactive' WHERE id = $1", [person.id]);
        
        // B. Close all active project assignments
        await pool.query(`
          UPDATE project_assignments 
          SET end_date = CURRENT_DATE 
          WHERE person_id = $1 AND (end_date IS NULL OR end_date > CURRENT_DATE)
        `, [person.id]);

        // C. Notify Admin & Finance
        await slackService.sendMessage(
          `Access Revoked: ${person.first_name} ${person.last_name} has been marked Inactive. Triggering final stipend calculation.`,
          'System Security Revocation'
        );
        
        console.log(`✅ Automated offboarding completed for ${person.first_name}`);
      }

    } catch (error) {
      console.error('❌ Offboarding workflow error:', error);
    }
  }
};
