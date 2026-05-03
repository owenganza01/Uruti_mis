import fs from 'fs';
import path from 'path';
import pg from 'pg';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function runAuditLogMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Creating audit_logs table...');
    
    const migrationSql = fs.readFileSync(
      path.join(__dirname, 'migrations/add-audit-logs-table.sql'),
      'utf8'
    );

    await client.query('BEGIN');
    await client.query(migrationSql);
    await client.query('COMMIT');
    
    console.log('✅ Audit logs table created successfully!');
    
    client.release();
    await pool.end();
    process.exit(0);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error creating audit logs table:', error);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

runAuditLogMigration();
