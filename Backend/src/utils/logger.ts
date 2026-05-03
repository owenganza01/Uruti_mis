import pino from 'pino';

const isDev = process.env.NODE_ENV === 'development';

/**
 * Centralized Logger Configuration
 * 
 * - Development: Pretty-printed, colorized output
 * - Production: Structured JSON logs for ingestion by DataDog/CloudWatch/ELK
 * - Automatically redacts sensitive fields (passwords, tokens, auth headers)
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: 'uruti-backend',
    env: process.env.NODE_ENV,
  },
  // Redact sensitive keys automatically
  redact: {
    paths: [
      'req.headers.authorization',
      'req.body.password',
      'password',
      'token',
      'secret',
      'tempPassword',
    ],
    remove: true,
  },
  formatters: {
    level: (label) => {
      return { level: label };
    },
  },
});
