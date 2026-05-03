import { transporter } from '../../config/email.js';
import { systemConfig } from '../config/config.service.js';
import { 
  getWelcomeTemplate, 
  getAssignmentTemplate, 
  getPasswordResetTemplate, 
  getNewUserWelcomeTemplate,
  getManagerWeeklyDigestTemplate 
} from './templates.js';

/**
 * Validates and retrieves the frontend URL from environment
 */
const getFrontendUrl = () => {
  const url = process.env.FRONTEND_URL || process.env.CORS_ORIGIN;
  if (!url) {
    throw new Error('FATAL: FRONTEND_URL is not defined in environment variables.');
  }
  return url;
};

/**
 * Validates and retrieves the sender identity
 */
const getFromEmail = () => {
  const company = systemConfig.get().general.companyName;
  const from = process.env.SMTP_FROM || `"${company}" <no-reply@urutihub.com>`;
  return from;
};

export const emailService = {
  async sendWelcomeEmail(to: string, firstName: string) {
    const companyName = systemConfig.get().general.companyName;
    const loginUrl = `${getFrontendUrl()}/login`;
    const html = getWelcomeTemplate(firstName, loginUrl, companyName);
    
    await this.send(to, `Welcome to ${companyName} - Onboarding Complete`, html);
  },

  async sendAssignmentEmail(to: string, firstName: string, projectName: string, role: string) {
    const loginUrl = `${getFrontendUrl()}/projects`;
    const html = getAssignmentTemplate(firstName, projectName, role, loginUrl);

    await this.send(to, `New Assignment: ${projectName}`, html);
  },

  async sendPasswordResetEmail(to: string, firstName: string, token: string) {
    const companyName = systemConfig.get().general.companyName;
    const resetUrl = `${getFrontendUrl()}/reset-password?token=${token}`;
    const html = getPasswordResetTemplate(firstName, resetUrl, companyName);

    await this.send(to, `Reset Your Password - ${companyName}`, html);
  },

  async sendNewUserWelcomeEmail(to: string, firstName: string, tempPassword: string, role: string) {
    const companyName = systemConfig.get().general.companyName;
    const loginUrl = `${getFrontendUrl()}/login`;
    const html = getNewUserWelcomeTemplate(firstName, to, tempPassword, role, loginUrl, companyName);

    await this.send(to, `Your ${companyName} Account Details`, html);
  },

  async sendWeeklyDigest(to: string, managerName: string, startDate: string, endDate: string, teamStats: any[]) {
    const html = getManagerWeeklyDigestTemplate(managerName, startDate, endDate, teamStats);
    await this.send(to, `Weekly Team Digest (${startDate} - ${endDate})`, html);
  },

  async sendAdminSignupNotification(data: { adminEmail: string; candidateName: string; candidateEmail: string; signupLink: string }) {
    const companyName = systemConfig.get().general.companyName;
    const frontendUrl = getFrontendUrl();
    const approvalUrl = `${frontendUrl}${data.signupLink}`;
    
    const html = `
      <h2>New Signup Request</h2>
      <p>A new candidate has requested to join ${companyName}.</p>
      <p><strong>Name:</strong> ${data.candidateName}</p>
      <p><strong>Email:</strong> ${data.candidateEmail}</p>
      <p>Please review their profile and approve or reject their access request.</p>
      <p>
        <a href="${approvalUrl}" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">
          Review Signup
        </a>
      </p>
    `;

    await this.send(data.adminEmail, `New Signup Request: ${data.candidateName}`, html);
  },

  /**
   * Centralized send method to handle logging and mock mode
   */
  async send(to: string, subject: string, html: string) {
    if (!to) return;
    
    const from = getFromEmail();

    if (!process.env.SMTP_HOST) {
      console.log(`[MOCK EMAIL] FROM: ${from} | TO: ${to} | SUBJECT: ${subject}`);
      return;
    }

    try {
      await transporter.sendMail({ from, to, subject, html });
      console.log(`📧 Email sent to ${to} (${subject})`);
    } catch (error) {
      console.error(`❌ Failed to send email to ${to}:`, error);
    }
  }
};
