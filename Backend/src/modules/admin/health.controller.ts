import { Request, Response } from 'express';
import { pool } from '../../config/db.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';

/**
 * System Health Check Endpoint
 * 
 * Used by:
 * - AWS Application Load Balancer (ALB) health checks
 * - Kubernetes liveness/readiness probes
 * - Monitoring systems (DataDog, CloudWatch, Prometheus)
 * 
 * Returns:
 * - 200 OK: All critical services are up
 * - 503 Service Unavailable: One or more critical services are down
 */
export const getSystemHealth = async (req: Request, res: Response) => {
  const health = {
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    status: 'OK',
    services: {
      database: 'UNKNOWN',
      redis: 'UNKNOWN',
    },
  };

  // Check Database Connection
  try {
    await pool.query('SELECT 1');
    health.services.database = 'UP';
  } catch (err) {
    health.services.database = 'DOWN';
    health.status = 'DEGRADED';
    logger.error({ err }, 'Health check: Database connection failed');
  }

  // Check Redis Connection
  try {
    await redis.ping();
    health.services.redis = 'UP';
  } catch (err) {
    health.services.redis = 'DOWN';
    health.status = 'DEGRADED';
    logger.error({ err }, 'Health check: Redis connection failed');
  }

  // Return 503 if any critical service is down (for load balancer to remove from pool)
  const statusCode = health.status === 'OK' ? 200 : 503;

  res.status(statusCode).json(health);
};
