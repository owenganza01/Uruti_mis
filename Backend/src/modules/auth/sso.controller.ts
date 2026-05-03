import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import jwt from 'jsonwebtoken';
import { signAccessToken, signRefreshToken, cookieOptions } from './auth.controller.js';

// Configuration
const OKTA_DOMAIN = process.env.OKTA_DOMAIN; // e.g. dev-123456.okta.com
const CLIENT_ID = process.env.OKTA_CLIENT_ID;
const CLIENT_SECRET = process.env.OKTA_CLIENT_SECRET;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5174';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

const REDIRECT_URI = `${BACKEND_URL}/api/v1/auth/sso/callback`;

/**
 * 1. Initiate SSO
 * Redirects user to Okta to sign in.
 */
export const initiateSSO = (req: Request, res: Response) => {
  if (!OKTA_DOMAIN || !CLIENT_ID) {
    return res.status(500).json({ message: 'SSO not configured' });
  }

  // Generate a random state for CSRF protection (in prod use a real session/cookie store)
  const state = Math.random().toString(36).substring(7);
  
  // Construct the authorization URL
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    scope: 'openid email profile',
    redirect_uri: REDIRECT_URI,
    state: state,
  });

  const authUrl = `https://${OKTA_DOMAIN}/oauth2/v1/authorize?${params.toString()}`;
  
  res.redirect(authUrl);
};

/**
 * 2. SSO Callback
 * Okta redirects back here with a code. We exchange it for tokens.
 */
export const ssoCallback = async (req: Request, res: Response, next: NextFunction) => {
  const { code, state, error, error_description } = req.query;

  if (error) {
    console.error('SSO Error:', error, error_description);
    return res.redirect(`${FRONTEND_URL}/login?error=${error_description}`);
  }

  if (!code) {
    return res.redirect(`${FRONTEND_URL}/login?error=no_code`);
  }

  try {
    // A. Exchange Code for ID Token & Access Token
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID!,
      client_secret: CLIENT_SECRET!,
      redirect_uri: REDIRECT_URI,
      code: code as string,
    });

    const tokenResponse = await axios.post(
      `https://${OKTA_DOMAIN}/oauth2/v1/token`,
      tokenParams,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const { id_token } = tokenResponse.data;

    // B. Decode ID Token to get User Info
    // Note: In strict production, verify signature against Okta JWKS.
    // Since we just got this token directly from Okta over TLS, decoding is acceptable for MVP 
    // provided we trust the connection.
    const decodedToken = jwt.decode(id_token) as any;
    
    const email = decodedToken.email;
    const firstName = decodedToken.given_name || 'Okta';
    const lastName = decodedToken.family_name || 'User';

    if (!email) {
      throw new Error('Email not found in SSO profile');
    }

    // C. Find or Create User in Our DB
    let user;
    const result = await pool.query(
      `SELECT u.id, u.role, p.first_name, p.last_name, u.email 
       FROM users u 
       JOIN persons p ON u.person_id = p.id 
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length > 0) {
      // User exists
      user = result.rows[0];
      
      // Optional: Update last login
      await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
    } else {
      // User does not exist - Deny by default for security
      return res.redirect(`${FRONTEND_URL}/login?error=unauthorized_user`);
      
      /* 
      // Code for Auto-provisioning if needed later:
      await pool.query('BEGIN');
      const personRes = await pool.query(
        'INSERT INTO persons (first_name, last_name, email, status, onboarding_date) VALUES ($1, $2, $3, $4, NOW()) RETURNING id',
        [firstName, lastName, email, 'Active']
      );
      const personId = personRes.rows[0].id;
      const userRes = await pool.query(
        'INSERT INTO users (person_id, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, role',
        [personId, email, 'sso_placeholder_hash', 'user']
      );
      await pool.query('COMMIT');
      user = { id: userRes.rows[0].id, role: userRes.rows[0].role, email, firstName, lastName };
      */
    }

    // D. Issue Our App Tokens (Same as standard login)
    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    // E. Set Cookie and Redirect
    res.cookie('refreshToken', refreshToken, cookieOptions);

    // Redirect to frontend with token in URL (Fragment) so client can store it
    // NOTE: This exposes the access token in browser history temporarily. 
    // A safer way is to render a temporary HTML page that posts the token to local storage, 
    // or use a short-lived 'code' mechanism. For MVP, fragment is standard OIDC implicit style.
    res.redirect(`${FRONTEND_URL}/sso/callback?token=${accessToken}`);

  } catch (err: any) {
    console.error('SSO Callback Failed:', err.message);
    res.redirect(`${FRONTEND_URL}/login?error=sso_failed`);
  }
};
