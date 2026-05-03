import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';
import { pool } from '../config/db.js';
import { isTokenBlacklisted } from '../services/auth/tokenBlacklist.js';

// Type augmentation for Express Request
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        personId?: string;
        email: string;
        role: string;
        person_id?: string;
      };
      token?: string;
      tokenExp?: number;
    }
  }
}

interface JwtPayload {
  id: string;
  exp: number; // Expiry timestamp
}

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET is not defined in environment variables.');
  }
  return secret;
};

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token;
    if (req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('You are not logged in.', 401));
    }

    // 1. Check Blacklist (New Step)
    const isBlacklisted = await isTokenBlacklisted(token);
    if (isBlacklisted) {
      return next(new AppError('Token has been revoked. Please login again.', 401));
    }

    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as JwtPayload;

    const result = await pool.query(
      `SELECT u.id, u.person_id, u.email, u.role
       FROM users u
       WHERE u.id = $1`,
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return next(new AppError('User no longer exists.', 401));
    }

    req.user = {
      id: result.rows[0].id,
      personId: result.rows[0].person_id,
      email: result.rows[0].email,
      role: result.rows[0].role
    };

    // Attach raw token to request for logout use later
    (req as any).token = token;
    (req as any).tokenExp = decoded.exp; // Attach expiry for blacklist calculation

    next();
  } catch (error) {
    return next(new AppError('Invalid or expired token', 401));
  }
};

// Alias for protect - can be used interchangeably
export const authenticateToken = protect;

// Middleware to restrict access to specific roles
export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // req.user is populated by 'protect' or 'authenticateToken' middleware
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('Forbidden: You do not have the required role', 403));
    }
    next();
  };
};
