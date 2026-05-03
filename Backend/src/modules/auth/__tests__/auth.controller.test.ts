import request from 'supertest';
import express from 'express';
import { login } from '../auth.controller.js';
import { pool } from '../../../config/db.js';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';

// Mock dependencies
jest.mock('../../../config/db.js', () => ({
  pool: {
    query: jest.fn(),
  },
}));

jest.mock('../../../config/redis.js', () => ({
  redis: {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    ping: jest.fn(),
  },
}));

// Setup Express App for testing
const app = express();
app.use(express.json());
app.use(cookieParser());
app.post('/auth/login', login);

// Add error handler middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

describe('Auth Controller - Login', () => {
  let mockUser: any;
  let hashedPassword: string;

  beforeAll(async () => {
    // Create a valid hash for the mock
    hashedPassword = await bcrypt.hash('password123', 10);
  });

  afterAll(async () => {
    // Close actual connections that might have been opened due to ESM module loading order
    try {
      const actualDb = await import('../../../config/db.js');
      if (actualDb.pool && typeof actualDb.pool.end === 'function') {
        await actualDb.pool.end();
      }
    } catch (e) {
      // Ignore errors if module couldn't be loaded
    }

    try {
      const actualRedis = await import('../../../config/redis.js');
      if (actualRedis.redis && typeof actualRedis.redis.quit === 'function') {
        await actualRedis.redis.quit();
      }
    } catch (e) {
      // Ignore errors
    }
  });

  beforeEach(() => {
    // Reset mock user before each test
    mockUser = {
      id: 'user-123',
      email: 'test@example.com',
      password_hash: hashedPassword,
      role: 'user',
      preferences: {},
      first_name: 'Test',
      last_name: 'User'
    };
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should return 200 and tokens on valid credentials', async () => {
    // Mock DB response
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] }); // First query gets user
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // Second query updates last_login

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined(); // Access Token
    expect(res.body.data.user).toMatchObject({
      id: 'user-123',
      email: 'test@example.com',
      role: 'user',
      firstName: 'Test',
      lastName: 'User'
    });
    
    // Check Refresh Token Cookie
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toMatch(/refreshToken=.*HttpOnly/);
  });

  it('should return 401 on invalid password', async () => {
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Incorrect email or password/);
  });

  it('should return 401 if user does not exist', async () => {
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // No user found

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'nonexistent@example.com', password: 'password123' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should return 400 if email is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Please provide email and password/);
  });

  it('should return 400 if password is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should require MFA if enabled in user preferences', async () => {
    const mockUserWithMFA = {
      ...mockUser,
      preferences: { mfa_enabled: true }
    };

    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUserWithMFA] });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.mfaRequired).toBe(true);
    expect(res.body.userId).toBe('user-123');
    expect(res.body.token).toBeUndefined(); // No token issued yet
  });

  it('should update last_login timestamp on successful login', async () => {
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

    await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    // Verify UPDATE query was called
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect((pool.query as jest.Mock).mock.calls[1][0]).toMatch(/UPDATE users SET last_login/);
  });

  it('should set httpOnly cookie with refreshToken', async () => {
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(Array.isArray(cookies) ? cookies[0] : cookies).toMatch(/refreshToken=/);
    expect(Array.isArray(cookies) ? cookies[0] : cookies).toMatch(/HttpOnly/);
    expect(Array.isArray(cookies) ? cookies[0] : cookies).toMatch(/Path=\//);
  });

  it('should not expose password_hash in response', async () => {
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.password_hash).toBeUndefined();
  });
});
