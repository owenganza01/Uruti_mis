// Re-export the singleton pool from the dedicated db module
// This ensures the entire app uses the same connection pool
export { pool } from '../db/pool.js';