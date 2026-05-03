/**
 * env.ts in the Backend
 *
 * Drop-in env validation. Import this FIRST in server.ts — before anything else.
 * Crashes with a clear message if required vars are missing, so you never get a
 * cryptic "Cannot read property of undefined" in production.
 *
 * No extra dependencies — uses only Node built-ins.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load .env file before validation
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

interface EnvConfig {
  // Server
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  LOG_LEVEL: string;

  // Database
  DB_HOST: string;
  DB_PORT: number;
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DATABASE_URL?: string;

  // Auth
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;

  // Encryption (AES-256 — must be exactly 32 chars)
  ENCRYPTION_KEY: string;

  // Redis
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;

  // CORS
  CORS_ORIGIN: string;

  // Email — uses SMTP_ prefix (Gmail config)
  SMTP_HOST?: string;
  SMTP_PORT?: number;
  SMTP_SECURE?: boolean;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;

  // File uploads
  UPLOAD_DIR: string;
  MAX_FILE_SIZE: number;

  // SSO / Auth0-Okta
  OKTA_DOMAIN?: string;
  OKTA_CLIENT_ID?: string;
  OKTA_CLIENT_SECRET?: string;
  BACKEND_URL: string;
  FRONTEND_URL: string;

  // Storage (cloud — optional)
  STORAGE_PROVIDER?: 'local' | 's3' | 'azure';
  AWS_BUCKET_NAME?: string;
  AWS_REGION?: string;
  AZURE_STORAGE_CONNECTION_STRING?: string;
}

// Fields that MUST exist and be non-empty in every environment
const REQUIRED: Array<keyof EnvConfig> = [
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
];

// Fields required only in production
const REQUIRED_IN_PRODUCTION: Array<keyof EnvConfig> = [
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'OKTA_DOMAIN',
  'OKTA_CLIENT_ID',
  'OKTA_CLIENT_SECRET',
];

function validateEnv(): EnvConfig {
  const errors: string[] = [];
  const warnings: string[] = [];
  const env = process.env;

  // --- Required in all environments ---
  for (const key of REQUIRED) {
    if (!env[key] || env[key]!.trim() === '') {
      errors.push(`  ❌ ${key} is required but missing or empty`);
    }
  }

  // --- Required in production ---
  if (env.NODE_ENV === 'production') {
    for (const key of REQUIRED_IN_PRODUCTION) {
      if (!env[key] || env[key]!.trim() === '') {
        errors.push(`  ❌ ${key} is required in production but missing`);
      }
    }
  }

  // --- Security checks ---
  if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
    errors.push('  ❌ JWT_SECRET must be at least 32 characters long');
  }
  if (env.JWT_SECRET === 'changeme' || env.JWT_SECRET === 'secret') {
    errors.push('  ❌ JWT_SECRET is using a known insecure default — generate a real secret');
  }
  if (env.ENCRYPTION_KEY && env.ENCRYPTION_KEY.length !== 32) {
    errors.push(`  ❌ ENCRYPTION_KEY must be exactly 32 characters for AES-256 (currently ${env.ENCRYPTION_KEY?.length ?? 0})`);
  }

  // --- Dev-only warnings ---
  if (env.NODE_ENV !== 'production') {
    if (!env.SMTP_HOST) {
      warnings.push('  ⚠️  SMTP_HOST not set — email features will be disabled');
    }
    if (!env.REDIS_PASSWORD) {
      warnings.push('  ⚠️  REDIS_PASSWORD not set — OK for local dev, required in production');
    }
    if (!env.OKTA_DOMAIN) {
      warnings.push('  ⚠️  OKTA_DOMAIN not set — SSO login will be unavailable');
    }
  }

  // --- Bail out if any hard errors ---
  if (errors.length > 0) {
    console.error('\n🚨 FATAL: Environment validation failed. Fix these before starting:\n');
    errors.forEach(e => console.error(e));
    if (warnings.length > 0) {
      console.warn('\n⚠️  Warnings (fix before deploying to production):\n');
      warnings.forEach(w => console.warn(w));
    }
    console.error('\n');
    process.exit(1);
  }

  // --- Warnings only (non-fatal) ---
  if (warnings.length > 0) {
    console.warn('\n⚠️  Environment warnings:\n');
    warnings.forEach(w => console.warn(w));
    console.warn('\n');
  }

  // --- Build and return typed config ---
  return {
    NODE_ENV: (env.NODE_ENV as EnvConfig['NODE_ENV']) || 'development',
    PORT: parseInt(env.PORT || '3001', 10),
    LOG_LEVEL: env.LOG_LEVEL || 'info',

    DB_HOST: env.DB_HOST!,
    DB_PORT: parseInt(env.DB_PORT || '5432', 10),
    DB_NAME: env.DB_NAME!,
    DB_USER: env.DB_USER!,
    DB_PASSWORD: env.DB_PASSWORD!,
    DATABASE_URL: env.DATABASE_URL,

    JWT_SECRET: env.JWT_SECRET!,
    JWT_EXPIRES_IN: env.JWT_EXPIRES_IN || '7d',

    ENCRYPTION_KEY: env.ENCRYPTION_KEY!,

    REDIS_HOST: env.REDIS_HOST || 'localhost',
    REDIS_PORT: parseInt(env.REDIS_PORT || '6379', 10),
    REDIS_PASSWORD: env.REDIS_PASSWORD,

    CORS_ORIGIN: env.CORS_ORIGIN || 'http://localhost:5174',

    SMTP_HOST: env.SMTP_HOST,
    SMTP_PORT: env.SMTP_PORT ? parseInt(env.SMTP_PORT, 10) : undefined,
    SMTP_SECURE: env.SMTP_SECURE === 'true',
    SMTP_USER: env.SMTP_USER,
    SMTP_PASS: env.SMTP_PASS,
    SMTP_FROM: env.SMTP_FROM,

    UPLOAD_DIR: env.UPLOAD_DIR || './uploads/documents',
    MAX_FILE_SIZE: parseInt(env.MAX_FILE_SIZE || '5242880', 10),

    OKTA_DOMAIN: env.OKTA_DOMAIN,
    OKTA_CLIENT_ID: env.OKTA_CLIENT_ID,
    OKTA_CLIENT_SECRET: env.OKTA_CLIENT_SECRET,
    BACKEND_URL: env.BACKEND_URL || 'http://localhost:3001',
    FRONTEND_URL: env.FRONTEND_URL || 'http://localhost:5174',

    STORAGE_PROVIDER: (env.STORAGE_PROVIDER as EnvConfig['STORAGE_PROVIDER']) || 'local',
    AWS_BUCKET_NAME: env.AWS_BUCKET_NAME,
    AWS_REGION: env.AWS_REGION,
    AZURE_STORAGE_CONNECTION_STRING: env.AZURE_STORAGE_CONNECTION_STRING,
  };
}

// Singleton — validated once at startup
export const config = validateEnv();
