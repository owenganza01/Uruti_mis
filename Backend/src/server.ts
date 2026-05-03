// ⚠️  MUST BE FIRST IMPORT — validates all env vars before anything else loads
import './config/env.js';

import dotenv from 'dotenv';
import app from './app.js';
import { pool } from './config/db.js';
import { testDbConnection } from './db/pool.js';
import { logger } from './utils/logger.js';
import { escalationService } from './modules/notifications/escalation.service.js';
import { offboardingService } from './modules/people/offboarding.service.js';
import { auditRetentionService } from './modules/admin/audit-retention.service.js';
import { systemConfig } from './services/config/config.service.js';
import { redis } from './config/redis.js';
import { initWorkers, shutdownWorkers } from './services/queue/worker.manager.js';

dotenv.config();

const port = process.env.PORT || 3001;

// Define an async start function
const startServer = async () => {
  try {
    // 0. Verify Database Connection
    await testDbConnection();

    // 1. Initialize Configuration from DB (silent)
    await systemConfig.initialize();

    // 2. Initialize Background Workers (gracefully handle Redis failures in dev)
    try {
      initWorkers();
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        logger.warn('⚠️  Background workers failed to initialize - continuing without them', { 
          error: error instanceof Error ? error.message : String(error) 
        });
      } else {
        throw error;
      }
    }

    // 3. Start Express Server
    const server = app.listen(port, () => {
      logger.info({ port, env: process.env.NODE_ENV }, 'Server running');
      
      // Initialize Escalation Engine (silent - runs in background)
      const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
      
      setInterval(async () => {
        // Silent background tasks
        try {
          await escalationService.processEscalations();
          await offboardingService.processOffboardingWorkflows();
          await auditRetentionService.cleanupOldLogs(); // Cleanup audit logs older than 7 years
        } catch (error) {
          logger.error({ err: error }, 'Scheduled task failed');
        }
      }, TWENTY_FOUR_HOURS);

      // Optional: Run once 10 seconds after startup for debugging/dev
      if (process.env.NODE_ENV === 'development') {
        // Silent - run escalation check shortly after startup
        setTimeout(async () => {
          try {
            await escalationService.processEscalations();
            await offboardingService.processOffboardingWorkflows();
            await auditRetentionService.cleanupOldLogs();
          } catch (error) {
            logger.error({ err: error }, 'Initial scheduled task failed');
          }
        }, 10000);
      }
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (err: Error) => {
      logger.fatal({ err, name: err.name, message: err.message }, '💥 UNHANDLED REJECTION! Shutting down...');
      server.close(() => {
        process.exit(1);
      });
    });

    // Handle SIGTERM (e.g. from Docker)
    process.on('SIGTERM', async () => {
      logger.info('👋 SIGTERM RECEIVED. Shutting down gracefully');
      server.close(async () => {
        logger.info('HTTP server closed.');
        try {
          await shutdownWorkers();
          logger.info('Workers shut down.');
          await pool.end();
          logger.info('Database pool closed.');
          await redis.quit();
          logger.info('Redis connection closed.');
        } catch (err) {
          logger.error({ err }, 'Error during shutdown');
        }
        process.exit(0);
      });
    });

  } catch (error) {
    logger.fatal({ err: error }, '💥 FATAL: Failed to start server');
    process.exit(1);
  }
};

// Execute start
startServer();