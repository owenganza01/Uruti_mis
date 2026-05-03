import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { decrypt } from '../../utils/encryption.js';

/**
 * Get the authenticated user's profile
 * Returns user details with associated person information
 */
export const getMyProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return next(new AppError('User not authenticated', 401));
    }

    const result = await pool.query(
      `
      SELECT
        u.id,
        u.email,
        u.role,
        u.last_login,
        u.created_at,
        p.first_name,
        p.last_name,
        p.phone,
        p.address,
        p.education,
        p.portfolio_url,
        p.status,
        p.onboarding_date
      FROM users u
      JOIN persons p ON u.person_id = p.id
      WHERE u.id = $1
      `,
      [userId]
    );

    if (result.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    const profile = result.rows[0];

    res.status(200).json({
      success: true,
      data: {
        id: profile.id,
        email: decrypt(profile.email),
        role: profile.role,
        firstName: decrypt(profile.first_name),
        lastName: decrypt(profile.last_name),
        phone: decrypt(profile.phone),
        address: decrypt(profile.address),
        education: profile.education,
        portfolioUrl: profile.portfolio_url,
        status: profile.status,
        onboardingDate: profile.onboarding_date,
        lastLogin: profile.last_login,
        createdAt: profile.created_at
      }
    });
  } catch (error) {
    console.error('Fetch profile error:', error);
    next(error);
  }
};

/**
 * Change the authenticated user's password
 * Requires current password verification before allowing change
 */
export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    const { currentPassword, newPassword } = req.body;

    if (!userId) {
      return next(new AppError('User not authenticated', 401));
    }

    // Validation
    if (!currentPassword || !newPassword) {
      return next(new AppError('Current password and new password are required', 400));
    }

    if (newPassword.length < 8) {
      return next(new AppError('New password must be at least 8 characters', 400));
    }

    // Check if new password is same as current
    if (currentPassword === newPassword) {
      return next(new AppError('New password must be different from current password', 400));
    }

    // Get user's current password hash
    const result = await pool.query(
      `SELECT password_hash FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(
      currentPassword,
      result.rows[0].password_hash
    );

    if (!isValidPassword) {
      return next(new AppError('Current password is incorrect', 401));
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    await pool.query(
      `UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [hashedPassword, userId]
    );

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    next(error);
  }
};

/**
 * Get the authenticated user's preferences
 * Returns theme and language preferences
 */
export const getPreferences = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return next(new AppError('User not authenticated', 401));
    }

    const result = await pool.query(
      `SELECT preferences FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    // Return preferences with defaults if none exist
    const preferences = result.rows[0].preferences || {
      theme: 'system',
      language: 'en'
    };

    res.status(200).json({
      success: true,
      data: preferences
    });
  } catch (error) {
    console.error('Fetch preferences error:', error);
    next(error);
  }
};

/**
 * Update the authenticated user's preferences
 * Allows updating theme and language preferences
 */
export const updatePreferences = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    const { theme, language } = req.body;

    if (!userId) {
      return next(new AppError('User not authenticated', 401));
    }

    // Validation
    const allowedThemes = ['light', 'dark', 'system'];
    const allowedLanguages = ['en', 'fr'];

    if (theme && !allowedThemes.includes(theme)) {
      return next(new AppError('Invalid theme value. Must be: light, dark, or system', 400));
    }

    if (language && !allowedLanguages.includes(language)) {
      return next(new AppError('Invalid language value. Must be: en or fr', 400));
    }

    // Get current preferences
    const currentResult = await pool.query(
      `SELECT preferences FROM users WHERE id = $1`,
      [userId]
    );

    if (currentResult.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    // Merge new preferences with existing ones
    const currentPrefs = currentResult.rows[0].preferences || { theme: 'system', language: 'en' };
    const updatedPrefs = {
      ...currentPrefs,
      ...(theme && { theme }),
      ...(language && { language })
    };

    // Update preferences
    await pool.query(
      `UPDATE users SET preferences = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [JSON.stringify(updatedPrefs), userId]
    );

    res.status(200).json({
      success: true,
      message: 'Preferences updated successfully',
      data: updatedPrefs
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    next(error);
  }
};

/**
 * Get all supervisors (users with admin or manager role)
 * Accessible to admin and manager roles
 */
export const getSupervisors = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query(
      `
      SELECT
        u.id,
        u.email,
        u.role,
        p.id as person_id,
        p.first_name,
        p.last_name,
        p.phone,
        p.status
      FROM users u
      JOIN persons p ON u.person_id = p.id
      WHERE u.role IN ('admin', 'manager')
        AND p.status = 'Active'
      ORDER BY p.first_name, p.last_name
      `
    );

    res.status(200).json({
      success: true,
      data: result.rows.map(row => ({
        id: row.person_id,
        userId: row.id,
        email: row.email,
        role: row.role,
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        status: row.status
      }))
    });
  } catch (error) {
    console.error('Fetch supervisors error:', error);
    next(error);
  }
};
