import { Pool, PoolConfig } from 'pg';
import dotenv from 'dotenv';
import { logger } from '../utils/logger.js';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

// Configuration for the connection pool
const poolConfig: PoolConfig = {
  // Use connection string if available (Standard for Cloud Providers)
  connectionString: process.env.DATABASE_URL,
  
  // Fallback to individual variables if no connection string
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'uruti_hub',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',

  // Production Pooling Settings
  max: parseInt(process.env.DB_POOL_MAX || '20'), // Max number of clients in the pool
  idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000'), // How long a client is allowed to remain idle before being closed
  connectionTimeoutMillis: parseInt(process.env.DB_POOL_CONN_TIMEOUT || '2000'), // How long to wait for a connection

  // SSL Configuration (Required for most cloud DBs in production)
  ssl: isProduction && process.env.DB_SSL !== 'false' ? {
    rejectUnauthorized: false // Often needed for managed DBs with self-signed certs
  } : false
};

// Create the pool instance
export const pool = new Pool(poolConfig);

// Event listeners for monitoring
pool.on('connect', () => {
  if (!isProduction) {
    // console.log('📦 New client connected to database');
  }
});

pool.on('error', (err) => {
  logger.error({ err }, 'Unexpected error on idle client');
  // Don't exit process here; let the pool handle reconnection or fail specific requests
});

/**
 * Utility to test connection on startup
 */
export const testDbConnection = async () => {
  try {
    const client = await pool.connect();
    const res = await client.query('SELECT NOW() as now');
    client.release();
    logger.info(`Database connected successfully`);
  } catch (err) {
    logger.error({ err }, 'Database connection failed');
    process.exit(1); // Critical failure, exit
  }
};
