import { Queue, Worker, QueueEvents } from 'bullmq';
import { logger } from '../../utils/logger.js';

// Suppress BullMQ Redis version warnings
const originalConsoleWarn = console.warn;
console.warn = (...args: any[]) => {
  const msg = args.join(' ');
  if (msg.includes('Redis version') || msg.includes('6.2.0') || msg.includes('ECONNREFUSED')) {
    return; // Suppress Redis version and connection warnings
  }
  originalConsoleWarn.apply(console, args);
};

// Define Queue Names
export const QUEUES = {
  NOTIFICATIONS: 'notifications',
  ONBOARDING: 'onboarding',
  OFFBOARDING: 'offboarding',
  REPORTS: 'reports'
};

// Queue Configuration
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  retryStrategy: (times: number) => {
    // In development, fail fast instead of retrying continuously
    if (process.env.NODE_ENV === 'development' && times > 1) {
      return null; // Stop retrying
    }
    return Math.min(times * 50, 2000);
  },
  enableOfflineQueue: false, // Fail fast instead of queuing commands
};

// 1. Create Queues (Producers)
// Add skipVersionCheck to suppress Redis version warnings
const queueOptions = { 
  connection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: false,
  },
};

let notificationQueue: Queue | null = null;
let onboardingQueue: Queue | null = null;
let offboardingQueue: Queue | null = null;
let reportsQueue: Queue | null = null;

// Try to create queues, but if Redis is unavailable in dev, create stubs
try {
  notificationQueue = new Queue(QUEUES.NOTIFICATIONS, queueOptions);
  onboardingQueue = new Queue(QUEUES.ONBOARDING, queueOptions);
  offboardingQueue = new Queue(QUEUES.OFFBOARDING, queueOptions);
  reportsQueue = new Queue(QUEUES.REPORTS, queueOptions);
} catch (error) {
  if (process.env.NODE_ENV !== 'development') {
    throw error; // Fatal in production
  }
  logger.warn('⚠️  Failed to create queues - running without Redis in development mode');
}

// Export with null checks
export const getNotificationQueue = () => notificationQueue;
export const getOnboardingQueue = () => onboardingQueue;
export const getOffboardingQueue = () => offboardingQueue;
export const getReportsQueue = () => reportsQueue;

// 2. Define Worker Factory (Consumers)
// We will register processors in worker.manager.ts to keep this file clean
export const createWorker = (queueName: string, processor: any) => {
  // In dev, if queues aren't available, skip worker creation
  if (process.env.NODE_ENV === 'development' && !notificationQueue) {
    logger.warn(`⚠️  Skipping worker for ${queueName} - Redis unavailable`);
    // Return a mock worker that doesn't do anything
    return {
      close: async () => {},
      on: () => {}
    } as any;
  }

  const worker = new Worker(queueName, processor, { 
    connection,
    concurrency: 5, // Process 5 jobs at a time per worker
    limiter: {
      max: 10,
      duration: 1000 // Rate limit: 10 jobs per second
    },
    skipVersionCheck: true // Suppress Redis version warnings
  });

  worker.on('completed', (job) => {
    // Silent - only log errors, not every job completion
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, queueName, err: err.message }, 'Job failed');
  });
  
  return worker;
};

// 3. Graceful Shutdown
export const closeQueues = async () => {
  try {
    logger.info('🛑 Closing queues...');
    if (notificationQueue) await notificationQueue.close();
    if (onboardingQueue) await onboardingQueue.close();
    if (offboardingQueue) await offboardingQueue.close();
    if (reportsQueue) await reportsQueue.close();
    logger.info('✅ All queues closed.');
  } catch (error) {
    logger.warn('Failed to close queues gracefully', { error: error instanceof Error ? error.message : String(error) });
  }
};
