import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redis, redisAvailable } from '../config/redis.js';
import { Request, Response } from 'express';

// Helper to create a store connected to our Redis instance, or fallback to memory
const createStore = (prefix: string) => {
  // Only use Redis if it's available and production
  if (redisAvailable && process.env.NODE_ENV === 'production') {
    try {
      return new RedisStore({
        // @ts-ignore - Redis type compatibility
        sendCommand: (...args: string[]) => redis.call(...args),
        prefix: `rl:${prefix}:`,
      });
    } catch (err) {
      // Fall through to memory store
    }
  }
  // Return undefined to use default memory store
  return undefined;
};

/**
 * General API Rate Limiter
 * 100 requests per 15 minutes per IP
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  store: createStore('api'),
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  }
});

/**
 * Strict Limiter for Auth Endpoints (Login)
 * 10 requests per 15 minutes per IP
 * Prevents brute-force password guessing
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth'),
  message: {
    success: false,
    message: 'Too many login attempts, please try again after 15 minutes.'
  }
});

/**
 * Very Strict Limiter for Sensitive Ops (Forgot Password / Reset)
 * 5 requests per hour per IP
 * Prevents email enumeration and spamming
 */
export const sensitiveOpsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('sensitive'),
  message: {
    success: false,
    message: 'Too many attempts, please try again after an hour.'
  }
});

/**
 * Lenient Limiter for Bulk Import Operations
 * 10 requests per 15 minutes per IP
 * Higher limit than auth but still reasonable
 */
export const bulkImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('bulk-import'),
  message: {
    success: false,
    message: 'Too many bulk import requests, please try again after 15 minutes.'
  }
});
