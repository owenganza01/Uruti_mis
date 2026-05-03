import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { logger } from '../utils/logger.js';

dotenv.config();

const isDev = process.env.NODE_ENV !== 'production';

export const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: !isDev
  }
});

// Only log verification in dev or if explicitly configured
if (process.env.SMTP_HOST) {
  transporter.verify((error) => {
    if (error) {
      logger.error({ error: error.message }, 'SMTP Connection Error');
    } else {
      logger.info('SMTP Server Ready');
    }
  });
}
