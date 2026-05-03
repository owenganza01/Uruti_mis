import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function fixAdmin() {
  const client = await pool.connect();
  
  try {
    console.log('🔧 Fixing admin credentials...');
    
    await client.query('BEGIN');
    
    // 1. Delete existing admin
    await client.query("DELETE FROM users WHERE email = 'admin@urutihub.com'");
    await client.query("DELETE FROM persons WHERE email = 'admin@urutihub.com'");
    console.log('🗑️  Deleted old admin user');
    
    // 2. Create new person
    const personRes = await client.query(`
      INSERT INTO persons (first_name, last_name, email, status, onboarding_date)
      VALUES ('System', 'Admin', 'admin@urutihub.com', 'Active', CURRENT_DATE)
      RETURNING id
    `);
    const personId = personRes.rows[0].id;
    console.log('✅ Created person record');

    // 3. Create user with correct hash for 'admin123'
    const hashedPassword = '$2a$10$PhGXlzDjShqRwO7VbMg1UegYAj0W/V6e0FAJc94ZuGhXTVLnGrQAO';
    
    await client.query(`
      INSERT INTO users (person_id, email, password_hash, role)
      VALUES ($1, 'admin@urutihub.com', $2, 'admin')
    `, [personId, hashedPassword]);
    
    await client.query('COMMIT');
    console.log('✅ Admin user fixed: admin@urutihub.com / admin123');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Fix failed:', error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

fixAdmin();
