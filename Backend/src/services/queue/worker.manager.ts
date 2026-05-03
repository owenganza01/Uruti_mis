import { createWorker, QUEUES, closeQueues } from './queue.service.js';
import { onboardingProcessor } from './workers/onboarding.worker.js';
import { notificationProcessor } from './workers/notification.worker.js';
import { Worker } from 'bullmq';
import { logger } from '../../utils/logger.js';

// Store worker references for graceful shutdown
const workers: Worker[] = [];

/**
 * Initialize all background workers
 * 
 * Workers are long-running processes that listen to their respective queues
 * and process jobs asynchronously. Each worker can handle multiple jobs
 * concurrently based on the concurrency setting.
 * 
 * In development mode without Redis, workers are skipped gracefully.
 */
export const initWorkers = () => {
  try {
    // Onboarding Worker - Handles new person provisioning
    const onboardingWorker = createWorker(QUEUES.ONBOARDING, onboardingProcessor);
    workers.push(onboardingWorker);
    
    // Notification Worker - Handles email notifications
    const notificationWorker = createWorker(QUEUES.NOTIFICATIONS, notificationProcessor);
    workers.push(notificationWorker);
    
    // TODO: Add more workers as needed:
    // const offboardingWorker = createWorker(QUEUES.OFFBOARDING, offboardingProcessor);
    // const reportsWorker = createWorker(QUEUES.REPORTS, reportsProcessor);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      logger.warn('⚠️  Failed to initialize workers - continuing without them', { 
        error: error instanceof Error ? error.message : String(error) 
      });
    } else {
      throw error;
    }
  }
};

/**
 * Gracefully shutdown all workers and close queues
 * 
 * This should be called during application shutdown (SIGTERM, SIGINT)
 * to ensure all jobs are completed or properly saved before exit.
 */
export const shutdownWorkers = async () => {
  logger.info('🛑 Shutting down workers...');
  
  // Close all workers
  for (const worker of workers) {
    await worker.close();
  }
  
  // Close all queues
  await closeQueues();
  
  logger.info('✅ All workers and queues shut down successfully.');
};
