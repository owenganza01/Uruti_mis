/**
 * Seed audit logs with sample data for testing
 */

import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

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

async function seedAuditLogs() {
  const client = await pool.connect();
  
  try {
    console.log('🌱 Seeding audit logs...');

    // Get admin user (join users and persons)
    const adminQuery = await client.query(`
      SELECT p.id, p.email, u.role 
      FROM persons p 
      JOIN users u ON u.person_id = p.id 
      WHERE u.role = 'admin' 
      LIMIT 1
    `);
    
    const adminId = adminQuery.rows[0]?.id;
    const adminEmail = adminQuery.rows[0]?.email;

    if (!adminId) {
      console.error('❌ Admin user not found. Run seed-test-data.js first.');
      await pool.end();
      process.exit(1);
    }

    console.log(`✅ Found admin user: ${adminEmail}`);

    // Get some entities for realistic audit trails
    const projectQuery = await client.query(`SELECT id FROM projects LIMIT 1`);
    const personQuery = await client.query(`SELECT id FROM persons WHERE email != 'admin@uruti.com' LIMIT 1`);
    const timeLogQuery = await client.query(`SELECT id FROM time_logs LIMIT 1`);

    const projectId = projectQuery.rows[0]?.id;
    const personId = personQuery.rows[0]?.id;
    const timeLogId = timeLogQuery.rows[0]?.id;

    // Sample audit logs
    const sampleLogs = [
      {
        entity_type: 'project',
        entity_id: projectId,
        action: 'CREATE',
        before_data: null,
        after_data: { name: 'New Project', status: 'active', budget: 50000 },
        performed_by: adminId
      },
      {
        entity_type: 'project',
        entity_id: projectId,
        action: 'UPDATE',
        before_data: { status: 'active', budget: 50000 },
        after_data: { status: 'active', budget: 75000 },
        performed_by: adminId
      },
      {
        entity_type: 'person',
        entity_id: personId,
        action: 'UPDATE',
        before_data: { firstName: 'John', lastName: 'Doe', department: 'Engineering' },
        after_data: { firstName: 'John', lastName: 'Doe', department: 'Product' },
        performed_by: adminId
      },
      {
        entity_type: 'time_log',
        entity_id: timeLogId,
        action: 'CREATE',
        before_data: null,
        after_data: { hours: 8, date: '2024-01-15', approved: false },
        performed_by: adminId
      },
      {
        entity_type: 'time_log',
        entity_id: timeLogId,
        action: 'UPDATE',
        before_data: { approved: false, approved_by: null },
        after_data: { approved: true, approved_by: adminId },
        performed_by: adminId
      },
    ];

    for (const log of sampleLogs) {
      await client.query(
        `INSERT INTO audit_logs (entity_type, entity_id, action, before_data, after_data, performed_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          log.entity_type,
          log.entity_id,
          log.action,
          log.before_data ? JSON.stringify(log.before_data) : null,
          JSON.stringify(log.after_data),
          log.performed_by
        ]
      );
    }

    console.log(`✅ Seeded ${sampleLogs.length} audit log entries`);
    console.log('🎉 Audit log seeding completed successfully!');
    
    client.release();
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding audit logs:', error);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

seedAuditLogs();
