import { Request, Response, NextFunction } from 'express';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

export const setupMFA = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const userEmail = req.user!.email;

    // 1. Generate a unique secret for the user
    const secret = authenticator.generateSecret();
    
    // 2. Create the OTP Auth URL (for Google Authenticator/Authy)
    const otpauth = authenticator.keyuri(userEmail, 'Uruti Hub PPMS', secret);

    // 3. Generate QR Code as DataURL
    const qrCodeUrl = await QRCode.toDataURL(otpauth);

    // 4. Temporarily store secret (In real life, save to DB user.mfa_secret)
    // For now, we return it to the frontend to complete verification
    res.json({
      success: true,
      qrCode: qrCodeUrl,
      secret: secret 
    });
  } catch (error) {
    next(new AppError('Failed to setup MFA', 500));
  }
};

export const verifyAndEnableMFA = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, secret } = req.body;
    const userId = req.user!.id;

    const isValid = authenticator.check(token, secret);

    if (!isValid) {
      return next(new AppError('Invalid verification code', 400));
    }

    // DB Logic (Mocked): 
    // UPDATE users SET mfa_enabled = true, mfa_secret = secret WHERE id = userId
    // For now, we'll update the preferences JSONB field
    await pool.query(
      `UPDATE users 
       SET preferences = COALESCE(preferences, '{}'::jsonb) || 
           jsonb_build_object('mfa_enabled', true, 'mfa_secret', $1)
       WHERE id = $2`,
      [secret, userId]
    );
    
    res.json({
      success: true,
      message: 'MFA enabled successfully'
    });
  } catch (error) {
    next(new AppError('MFA verification failed', 500));
  }
};
