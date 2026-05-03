/**
 * Email Templates - Refactored for Dynamic Branding
 */

export const getWelcomeTemplate = (firstName: string, loginUrl: string, companyName: string) => `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #3B82F6; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1>Welcome to ${companyName}!</h1>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
      <p>Hello ${firstName},</p>
      <p>We are excited to have you on board. Your profile has been successfully created in the ${companyName} Management System.</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${loginUrl}" style="padding: 12px 24px; background-color: #10B981; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Access Your Account</a>
      </div>
      <p>Best regards,<br>The ${companyName} Team</p>
    </div>
  </div>
</body>
</html>
`;

export const getAssignmentTemplate = (firstName: string, projectName: string, role: string, loginUrl: string) => `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #6366F1; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1>New Project Assignment</h1>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
      <p>Hello ${firstName},</p>
      <p>You have been assigned to a new project:</p>
      <h3 style="color: #4F46E5;">${projectName}</h3>
      <p><strong>Role:</strong> ${role}</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${loginUrl}" style="padding: 12px 24px; background-color: #3B82F6; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">View Assignment</a>
      </div>
    </div>
  </div>
</body>
</html>
`;

export const getPasswordResetTemplate = (firstName: string, resetUrl: string, companyName: string) => `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #EF4444; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1>🔐 Password Reset Request</h1>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
      <p>Hello ${firstName},</p>
      <p>We received a request to reset your password for ${companyName}. If you didn't make this request, you can safely ignore this email.</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetUrl}" style="padding: 12px 24px; background-color: #EF4444; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
      </div>
      <p style="color: #666; font-size: 14px;">This link will expire in 1 hour for security.</p>
      <p>Best regards,<br>The ${companyName} Team</p>
    </div>
  </div>
</body>
</html>
`;

export const getNewUserWelcomeTemplate = (firstName: string, email: string, tempPassword: string, role: string, loginUrl: string, companyName: string) => `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #10B981; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1>🎉 Welcome to ${companyName}!</h1>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
      <p>Hello ${firstName},</p>
      <p>Your account has been created in the ${companyName} System. Here are your credentials:</p>
      <div style="background: #f8f9fa; border-left: 4px solid #10B981; padding: 15px; margin: 20px 0;">
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Temporary Password:</strong> <code>${tempPassword}</code></p>
        <p><strong>Role:</strong> ${role.toUpperCase()}</p>
      </div>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${loginUrl}" style="padding: 12px 24px; background-color: #10B981; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Login Now</a>
      </div>
      <p>Best regards,<br>The ${companyName} Team</p>
    </div>
  </div>
</body>
</html>
`;

export const getManagerWeeklyDigestTemplate = (
  managerName: string,
  startDate: string,
  endDate: string,
  teamStats: Array<{ name: string; totalHours: number; projects: string[] }>
) => {
  const rows = teamStats.map(stat => `
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 10px;">${stat.name}</td>
      <td style="padding: 10px;">${(stat.projects && stat.projects.length > 0) ? stat.projects.join(', ') : 'No activity'}</td>
      <td style="padding: 10px; font-weight: bold; text-align: right;">${stat.totalHours}h</td>
    </tr>
  `).join('');

  return `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1>Weekly Team Digest</h1>
      <p style="margin: 0; font-size: 14px;">${startDate} - ${endDate}</p>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
      <p>Hello ${managerName},</p>
      <p>Here is the activity summary for your team this week:</p>
      
      <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        <thead>
          <tr style="background-color: #f8f9fa; text-align: left;">
            <th style="padding: 10px;">Employee</th>
            <th style="padding: 10px;">Active Projects</th>
            <th style="padding: 10px; text-align: right;">Hours Logged</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${process.env.FRONTEND_URL || 'http://localhost:5174'}/timelogs" style="padding: 12px 24px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Review Detailed Logs</a>
      </div>
    </div>
  </div>
</body>
</html>
`;
};

