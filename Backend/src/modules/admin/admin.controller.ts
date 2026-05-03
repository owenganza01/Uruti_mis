import { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { emailService } from '../../services/email/email.service.js';

/**
 * Get all users (Admin only)
 */
export const getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.email,
        u.role,
        u.last_login,
        u.created_at,
        p.first_name,
        p.last_name,
        p.phone,
        p.status,
        p.onboarding_date
      FROM users u
      LEFT JOIN persons p ON u.person_id = p.id
      ORDER BY u.created_at DESC
    `);

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Admin fetch users error:', error);
    next(new AppError('Failed to load users', 500));
  }
};

/**
 * Create a new user (Admin only)
 */
export const createUser = async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  
  try {
    const { email, firstName, lastName, phone, role, status = 'Active' } = req.body;

    // Validate required fields
    if (!email || !firstName || !lastName || !role) {
      return next(new AppError('Email, first name, last name, and role are required', 400));
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return next(new AppError('Invalid email format', 400));
    }

    // Validate role
    const validRoles = ['admin', 'manager'];
    if (!validRoles.includes(role.toLowerCase())) {
      return next(new AppError('Invalid role. Must be admin or manager', 400));
    }

    await client.query('BEGIN');

    // Check if user with email already exists
    const existingUser = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return next(new AppError('User with this email already exists', 400));
    }

    // Generate temporary password
    const tempPassword = crypto.randomBytes(8).toString('hex');
    const hashedPassword = await bcrypt.hash(tempPassword, 12);

    // Create person record
    const personResult = await client.query(
      `INSERT INTO persons (first_name, last_name, email, phone, status, onboarding_date)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id`,
      [firstName, lastName, email.toLowerCase(), phone || null, status]
    );

    const personId = personResult.rows[0].id;

    // Create user record
    const userResult = await client.query(
      `INSERT INTO users (email, password, role, person_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, role, created_at`,
      [email.toLowerCase(), hashedPassword, role.toLowerCase(), personId]
    );

    await client.query('COMMIT');

    const newUser = userResult.rows[0];

    // Send welcome email with temporary password
    try {
      await emailService.sendNewUserWelcomeEmail(
        email,
        firstName,
        tempPassword,
        role
      );
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError);
      // Don't fail the user creation if email fails
    }

    res.status(201).json({
      success: true,
      message: 'User created successfully. Welcome email sent with temporary password.',
      data: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        firstName,
        lastName,
        personId
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create user error:', error);
    next(new AppError('Failed to create user', 500));
  } finally {
    client.release();
  }
};

/**
 * Update user role or status (Admin only)
 */
export const updateUser = async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  
  try {
    const { userId } = req.params;
    const { role, status, firstName, lastName, phone } = req.body;

    if (!userId) {
      return next(new AppError('User ID is required', 400));
    }

    await client.query('BEGIN');

    // Get user with person info
    const userResult = await client.query(
      `SELECT u.id, u.person_id, u.role, p.status
       FROM users u
       LEFT JOIN persons p ON u.person_id = p.id
       WHERE u.id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return next(new AppError('User not found', 404));
    }

    const user = userResult.rows[0];

    // Update user role if provided
    if (role) {
      const validRoles = ['admin', 'manager'];
      if (!validRoles.includes(role.toLowerCase())) {
        await client.query('ROLLBACK');
        return next(new AppError('Invalid role. Must be admin or manager', 400));
      }

      await client.query(
        'UPDATE users SET role = $1 WHERE id = $2',
        [role.toLowerCase(), userId]
      );
    }

    // Update person info if provided
    if (user.person_id && (status || firstName || lastName || phone)) {
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (status) {
        updates.push(`status = $${paramIndex++}`);
        values.push(status);
      }
      if (firstName) {
        updates.push(`first_name = $${paramIndex++}`);
        values.push(firstName);
      }
      if (lastName) {
        updates.push(`last_name = $${paramIndex++}`);
        values.push(lastName);
      }
      if (phone !== undefined) {
        updates.push(`phone = $${paramIndex++}`);
        values.push(phone || null);
      }

      if (updates.length > 0) {
        values.push(user.person_id);
        await client.query(
          `UPDATE persons SET ${updates.join(', ')} WHERE id = $${paramIndex}`,
          values
        );
      }
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'User updated successfully'
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update user error:', error);
    next(new AppError('Failed to update user', 500));
  } finally {
    client.release();
  }
};

/**
 * Delete a user (Admin only)
 */
export const deleteUser = async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  
  try {
    const { userId } = req.params;

    if (!userId) {
      return next(new AppError('User ID is required', 400));
    }

    await client.query('BEGIN');

    // Get user info
    const userResult = await client.query(
      'SELECT id, person_id, role FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return next(new AppError('User not found', 404));
    }

    const user = userResult.rows[0];

    // Prevent deleting the last admin
    if (user.role === 'admin') {
      const adminCount = await client.query(
        "SELECT COUNT(*) as count FROM users WHERE role = 'admin'"
      );
      
      if (parseInt(adminCount.rows[0].count) <= 1) {
        await client.query('ROLLBACK');
        return next(new AppError('Cannot delete the last admin user', 400));
      }
    }

    // Delete user (person will be handled by CASCADE or kept for historical data)
    await client.query('DELETE FROM users WHERE id = $1', [userId]);

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete user error:', error);
    next(new AppError('Failed to delete user', 500));
  } finally {
    client.release();
  }
};

/**
 * Get all pending signups for admin approval
 */
export const getPendingSignups = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query(`
      SELECT
        ps.id,
        ps.person_id,
        ps.phone,
        ps.address,
        ps.education,
        ps.portfolio_url,
        ps.submission_date,
        ps.approval_status,
        p.first_name,
        p.last_name,
        p.email,
        u.id as user_id
      FROM pending_signups ps
      JOIN persons p ON ps.person_id = p.id
      JOIN users u ON p.id = u.person_id
      WHERE ps.approval_status = 'Pending'
      ORDER BY ps.submission_date DESC
    `);

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get pending signups error:', error);
    next(new AppError('Failed to load pending signups', 500));
  }
};

/**
 * Approve a pending signup
 */
export const approveSignup = async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  
  try {
    const { signupId } = req.params;
    const adminId = (req as any).user?.id;

    if (!signupId) {
      return next(new AppError('Signup ID is required', 400));
    }

    if (!adminId) {
      return next(new AppError('Admin ID not found', 401));
    }

    await client.query('BEGIN');

    // Get pending signup details
    const signupResult = await client.query(
      `SELECT ps.person_id, p.first_name, p.last_name, p.email
       FROM pending_signups ps
       JOIN persons p ON ps.person_id = p.id
       WHERE ps.id = $1 AND ps.approval_status = 'Pending'`,
      [signupId]
    );

    if (signupResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return next(new AppError('Signup not found or already processed', 404));
    }

    const signup = signupResult.rows[0];

    // Update pending_signups record
    await client.query(
      `UPDATE pending_signups 
       SET approval_status = 'Approved', approved_by = $1, approved_at = NOW()
       WHERE id = $2`,
      [adminId, signupId]
    );

    // Update persons status to Active
    await client.query(
      `UPDATE persons SET status = 'Active', onboarding_date = NOW() WHERE id = $1`,
      [signup.person_id]
    );

    // Send approval email to user
    try {
      await emailService.send(
        signup.email,
        'Account Approved - Welcome to Uruti Hub!',
        `
          <h2>Welcome to Uruti Hub!</h2>
          <p>Hello ${signup.first_name},</p>
          <p>Congratulations! Your account has been approved and is now active.</p>
          <p>You can now log in and start using the system.</p>
          <p>
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5174'}/login" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">
              Login to Uruti Hub
            </a>
          </p>
        `
      );
    } catch (emailError) {
      console.error('Failed to send approval email:', emailError);
    }

    // Create notification for the user (if notifications table exists)
    try {
      await client.query(
        `INSERT INTO admin_notifications (admin_id, notification_type, title, message)
         VALUES ($1, $2, $3, $4)`,
        [
          signup.person_id,
          'SIGNUP_APPROVED',
          'Your Account Has Been Approved!',
          'Your signup request has been approved. You can now log in and start using Uruti Hub.'
        ]
      );
    } catch (notifError) {
      console.error('Failed to create notification:', notifError);
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Signup approved. ${signup.first_name} ${signup.last_name} can now log in.`
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Approve signup error:', error);
    next(new AppError('Failed to approve signup', 500));
  } finally {
    client.release();
  }
};

/**
 * Reject a pending signup
 */
export const rejectSignup = async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  
  try {
    const { signupId } = req.params;
    const { rejectionReason } = req.body;
    const adminId = (req as any).user?.id;

    if (!signupId) {
      return next(new AppError('Signup ID is required', 400));
    }

    if (!rejectionReason) {
      return next(new AppError('Rejection reason is required', 400));
    }

    if (!adminId) {
      return next(new AppError('Admin ID not found', 401));
    }

    await client.query('BEGIN');

    // Get pending signup details
    const signupResult = await client.query(
      `SELECT ps.person_id, p.first_name, p.last_name, p.email
       FROM pending_signups ps
       JOIN persons p ON ps.person_id = p.id
       WHERE ps.id = $1 AND ps.approval_status = 'Pending'`,
      [signupId]
    );

    if (signupResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return next(new AppError('Signup not found or already processed', 404));
    }

    const signup = signupResult.rows[0];

    // Update pending_signups record
    await client.query(
      `UPDATE pending_signups 
       SET approval_status = 'Rejected', rejection_reason = $1, approved_by = $2, approved_at = NOW()
       WHERE id = $3`,
      [rejectionReason, adminId, signupId]
    );

    // Update persons status to Inactive
    await client.query(
      `UPDATE persons SET status = 'Inactive' WHERE id = $1`,
      [signup.person_id]
    );

    // Send rejection email to user
    try {
      await emailService.send(
        signup.email,
        'Your Signup Request - Not Approved',
        `
          <h2>Signup Request Update</h2>
          <p>Hello ${signup.first_name},</p>
          <p>Thank you for your interest in joining Uruti Hub. Unfortunately, your signup request has not been approved at this time.</p>
          <p><strong>Reason:</strong> ${rejectionReason}</p>
          <p>If you have any questions, please contact our team.</p>
        `
      );
    } catch (emailError) {
      console.error('Failed to send rejection email:', emailError);
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Signup rejected. ${signup.first_name} ${signup.last_name} has been notified.`
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Reject signup error:', error);
    next(new AppError('Failed to reject signup', 500));
  } finally {
    client.release();
  }
};

