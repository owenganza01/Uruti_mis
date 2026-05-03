import Redis from 'ioredis';
import dotenv from 'dotenv';
import { logger } from '../utils/logger.js';

dotenv.config();

// For development, make Redis optional with in-memory fallback
const isProduction = process.env.NODE_ENV === 'production';
const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379');
const redisPassword = process.env.REDIS_PASSWORD || undefined;

// Track connection state
export let redisAvailable = false;

// Create Redis instance
export const redis = new Redis({
  host: redisHost,
  port: redisPort,
  password: redisPassword,
  family: 4, // Force IPv4 only
  connectTimeout: 3000,
  retryStrategy(times) {
    if (isProduction) {
      // In production, fail faster
      if (times > 5) {
        logger.error('Redis connection failed in production - Redis is required');
        return null;
      }
    } else {
      // In dev, allow more retries but give up eventually
      if (times > 3) {
        logger.warn('Redis unavailable - running without cache (dev mode). Rate limiting and some features may not work correctly.');
        redisAvailable = false;
        return null;
      }
    }
    return Math.min(times * 100, 1000);
  },
  maxRetriesPerRequest: null,
  enableOfflineQueue: false, // Disable queue in dev to fail fast
});

redis.on('connect', () => {
  redisAvailable = true;
  logger.info('✅ Redis connected successfully');
});

redis.on('ready', () => {
  redisAvailable = true;
});

redis.on('error', (err) => {
  redisAvailable = false;
  if (isProduction) {
    logger.error({ err }, 'Redis connection error - required in production');
  } else {
    logger.warn('⚠️  Redis unavailable - using fallback (development mode)');
  }
});

redis.on('reconnecting', () => {
  logger.debug('Redis reconnecting...');
});
