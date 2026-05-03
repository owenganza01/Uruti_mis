import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { LoginDTO } from '@uruti-hub/shared';
import { emailService } from '../../services/email/email.service.js';
import { authenticator } from 'otplib';
import { blacklistToken } from '../../services/auth/tokenBlacklist.js';

// Helper to get secrets
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET is not defined in environment variables.');
  }
  return secret;
};

const getRefreshSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_REFRESH_SECRET is not defined in environment variables.');
  }
  return secret;
};

// Generate Tokens
export const signAccessToken = (id: string) => {
  return jwt.sign({ id }, getJwtSecret(), { expiresIn: '15m' }); // Short-lived (15 min)
};

export const signRefreshToken = (id: string) => {
  return jwt.sign({ id }, getRefreshSecret(), { expiresIn: '7d' }); // Long-lived (7 days)
};

// Cookie Options
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production', // Secure in prod (HTTPS)
  sameSite: (process.env.NODE_ENV === 'production' ? 'strict' : 'lax') as 'strict' | 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  const { email, password }: LoginDTO = req.body;

  try {
    // 1. Check if email and password exist
    if (!email || !password) {
      return next(new AppError('Please provide email and password', 400));
    }

    // 2. Check if user exists and password is correct
    const result = await pool.query(
      `SELECT u.id, u.password_hash, u.role, p.first_name, p.last_name, u.email, u.preferences
       FROM users u
       JOIN persons p ON u.person_id = p.id
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length === 0 || !(await bcrypt.compare(password, result.rows[0].password_hash))) {
      return next(new AppError('Incorrect email or password', 401));
    }

    const user = result.rows[0];

    // CHECK IF MFA IS ENABLED (from preferences JSONB)
    const mfaEnabled = user.preferences?.mfa_enabled || false;
    if (mfaEnabled) {
      return res.status(200).json({
        success: true,
        mfaRequired: true,
        userId: user.id // Return userId to identify them in the next step
      });
    }

    // 3. Update last login
    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    // 4. Issue Tokens
    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    // Send Refresh Token in Cookie
    res.cookie('refreshToken', refreshToken, cookieOptions);

    // Remove password from output
    user.password_hash = undefined;

    // Send Access Token in Body
    res.status(200).json({
      success: true,
      token: accessToken,
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.first_name,
          lastName: user.last_name
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const signup = async (req: Request, res: Response, next: NextFunction) => {
  const { firstName, lastName, email, phone, address, education, portfolioUrl, password } = req.body;

  try {
    // 1. Validate input
    if (!firstName || !lastName || !email || !phone || !education || !password) {
      return next(new AppError('Please provide all required fields', 400));
    }

    if (password.length < 8) {
      return next(new AppError('Password must be at least 8 characters long', 400));
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return next(new AppError('Please provide a valid email address', 400));
    }

    // 2. Check if user already exists
    const userExists = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (userExists.rows.length > 0) {
      return next(new AppError('User with this email already exists', 409));
    }

    // 3. Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // 4. Create person and pending signup record in transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create person with Pending status
      const personResult = await client.query(
        `INSERT INTO persons (first_name, last_name, email, phone, address, education, portfolio_url, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending')
         RETURNING id`,
        [firstName, lastName, email, phone, address || null, education, portfolioUrl || null]
      );

      const personId = personResult.rows[0].id;

      // Create user (without login capability until approved)
      const userResult = await client.query(
        `INSERT INTO users (person_id, email, password_hash, role, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         RETURNING id, email`,
        [personId, email, passwordHash, 'user']
      );

      // Create pending signup record
      const signupResult = await client.query(
        `INSERT INTO pending_signups (person_id, phone, address, education, portfolio_url)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [personId, phone, address || null, education, portfolioUrl || null]
      );

      const signupId = signupResult.rows[0].id;

      // Get all admin users
      const adminsResult = await client.query(
        `SELECT p.id, p.email FROM persons p
         JOIN users u ON p.id = u.person_id
         WHERE u.role = 'admin'`
      );

      // Create notifications for all admins
      for (const admin of adminsResult.rows) {
        await client.query(
          `INSERT INTO admin_notifications (admin_id, notification_type, signup_id, title, message, action_link)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            admin.id,
            'NEW_SIGNUP',
            signupId,
            `New Signup Request: ${firstName} ${lastName}`,
            `${firstName} ${lastName} (${email}) has requested to join. Review their profile and approve or reject.`,
            `/admin/signups/${signupId}`
          ]
        );

        // Send email notification to admin
        try {
          await emailService.sendAdminSignupNotification({
            adminEmail: admin.email,
            candidateName: `${firstName} ${lastName}`,
            candidateEmail: email,
            signupLink: `/admin/signups/${signupId}`
          });
        } catch (emailError) {
          console.error('Failed to send admin notification email:', emailError);
          // Don't fail the signup if email fails
        }
      }

      await client.query('COMMIT');

      // 5. Return success response (no auto-login)
      res.status(201).json({
        success: true,
        message: 'Account created successfully! Your profile will be reviewed by our team. You will receive an email once approved.',
        data: {
          email: email,
          firstName: firstName,
          lastName: lastName,
          status: 'Pending'
        }
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    // Handle unique constraint error
    if (error.code === '23505') {
      return next(new AppError('User with this email already exists', 409));
    }
    next(error);
  }
};

export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  const { email } = req.body;

  try {
    // 1. Validate email
    if (!email || !email.trim()) {
      return next(new AppError('Please provide an email address', 400));
    }

    // 2. Check if user exists
    const result = await pool.query(
      `SELECT u.id, u.email, p.first_name 
       FROM users u 
       JOIN persons p ON u.person_id = p.id 
       WHERE u.email = $1`,
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      // Security: Don't reveal if email exists or not
      return res.status(200).json({ 
        success: true, 
        message: 'If that email exists, a reset link has been sent.' 
      });
    }

    const user = result.rows[0];

    // 3. Generate Reset Token (32 bytes hex = 64 characters)
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // 4. Hash token for DB storage (Security best practice)
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    
    // 5. Set expiry (1 hour from now)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // 6. Save to DB
    await pool.query(
      `UPDATE users 
       SET reset_password_token = $1, 
           reset_password_expires = $2 
       WHERE id = $3`,
      [hashedToken, expiresAt, user.id]
    );

    // 7. Send Email (Send the raw token, not the hashed one)
    try {
      await emailService.sendPasswordResetEmail(user.email, user.first_name, resetToken);
    } catch (emailError) {
      console.error('Email sending failed:', emailError);
      // Continue anyway - don't expose email failure to user
    }

    res.status(200).json({
      success: true,
      message: 'If that email exists, a reset link has been sent.'
    });

  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  const { token, newPassword } = req.body;

  try {
    // 1. Validate inputs
    if (!token || !newPassword) {
      return next(new AppError('Token and new password are required', 400));
    }

    if (newPassword.length < 8) {
      return next(new AppError('Password must be at least 8 characters long', 400));
    }

    // 2. Hash the incoming token to compare with DB
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // 3. Find user with valid token and non-expired time
    const result = await pool.query(
      `SELECT u.id, p.first_name, p.last_name, u.email 
       FROM users u
       JOIN persons p ON u.person_id = p.id
       WHERE u.reset_password_token = $1 
       AND u.reset_password_expires > NOW()`,
      [hashedToken]
    );

    if (result.rows.length === 0) {
      return next(new AppError('Token is invalid or has expired', 400));
    }

    const user = result.rows[0];

    // 4. Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // 5. Update password and clear token fields
    await pool.query(
      `UPDATE users 
       SET password_hash = $1, 
           reset_password_token = NULL, 
           reset_password_expires = NULL,
           updated_at = NOW()
       WHERE id = $2`,
      [hashedPassword, user.id]
    );

    console.log(`✅ Password reset successful for ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now login with your new password.'
    });

  } catch (error) {
    next(error);
  }
};

export const loginMFA = async (req: Request, res: Response, next: NextFunction) => {
  const { userId, token } = req.body;

  try {
    const result = await pool.query(
      'SELECT u.id, u.role, p.first_name, p.last_name, u.email, u.preferences FROM users u JOIN persons p ON u.person_id = p.id WHERE u.id = $1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    const user = result.rows[0];
    const mfaSecret = user.preferences?.mfa_secret;

    if (!mfaSecret) {
      return next(new AppError('MFA not configured', 400));
    }

    const isValid = authenticator.check(token, mfaSecret);

    if (!isValid) {
      return next(new AppError('Invalid MFA token', 401));
    }

    // Update last login
    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    // Issue Tokens
    const accessToken = signAccessToken(userId);
    const refreshToken = signRefreshToken(userId);

    // Send Refresh Token in Cookie
    res.cookie('refreshToken', refreshToken, cookieOptions);
    
    res.json({ 
      success: true, 
      token: accessToken,
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.first_name,
          lastName: user.last_name
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1. Clear the Refresh Token Cookie
    res.clearCookie('refreshToken', { ...cookieOptions, maxAge: 0 });
    
    // 2. Blacklist the Access Token
    // 'protect' middleware attaches 'token' and 'tokenExp' to req
    const token = (req as any).token;
    const exp = (req as any).tokenExp;
    
    if (token && exp) {
      const now = Math.floor(Date.now() / 1000);
      const timeToLive = exp - now;
      
      // Only blacklist if it hasn't already expired
      if (timeToLive > 0) {
        await blacklistToken(token, timeToLive);
        // Silent - token blacklisted successfully
      }
    }
    
    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Refresh Access Token
 * Checks the cookie for a valid refresh token and issues a new access token
 */
export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return next(new AppError('No refresh token provided', 401));
    }

    // Verify token
    const decoded = jwt.verify(refreshToken, getRefreshSecret()) as { id: string };

    // Check if user still exists
    const result = await pool.query('SELECT id FROM users WHERE id = $1', [decoded.id]);
    if (result.rows.length === 0) {
      return next(new AppError('User belonging to this token no longer exists', 401));
    }

    // Issue new tokens (Rotation)
    const newAccessToken = signAccessToken(decoded.id);
    const newRefreshToken = signRefreshToken(decoded.id);

    // Send new refresh token (Rotation)
    res.cookie('refreshToken', newRefreshToken, cookieOptions);

    res.status(200).json({
      success: true,
      token: newAccessToken
    });

  } catch (error) {
    // If verify fails, clear the cookie
    res.clearCookie('refreshToken', { ...cookieOptions, maxAge: 0 });
    return next(new AppError('Invalid or expired refresh token', 401));
  }
};