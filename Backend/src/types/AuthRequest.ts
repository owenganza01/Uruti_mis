import { Request } from 'express';

/**
 * AuthUser represents the authenticated user information attached to requests
 */
export interface AuthUser {
  id: string;
  email: string;
  role: string;
  person_id: string;
  personId?: string; // backward compatibility
  first_name?: string;
  last_name?: string;
  is_active?: boolean;
}

/**
 * AuthRequest extends Express Request with authenticated user object
 */
export interface AuthRequest extends Request {
  user?: AuthUser;
}
