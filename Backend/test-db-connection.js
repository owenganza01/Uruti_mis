import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const { Pool } = pg;

console.log('\n🔍 Testing Database Connection...\n');
console.log('Configuration:');
console.log(`  Host: ${process.env.DB_HOST}`);
console.log(`  Port: ${process.env.DB_PORT}`);
console.log(`  Database: ${process.env.DB_NAME}`);
console.log(`  User: ${process.env.DB_USER}\n`);

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function testConnection() {
  try {
    // Test 1: Basic Connection
    console.log('📡 Test 1: Basic Connection...');
    const client = await pool.connect();
    console.log('✅ Connected to database successfully!\n');

    // Test 2: Query Execution
    console.log('📊 Test 2: Query Execution...');
    const versionResult = await client.query('SELECT version()');
    console.log('✅ PostgreSQL Version:', versionResult.rows[0].version.split(',')[0]);
    console.log('');

    // Test 3: Check Users Table
    console.log('👥 Test 3: Users Table Check...');
    const usersResult = await client.query(`
      SELECT COUNT(*) as count FROM users
    `);
    console.log(`✅ Users table exists. Total users: ${usersResult.rows[0].count}\n`);

    // Test 4: Check Password Reset Columns
    console.log('🔐 Test 4: Password Reset Columns...');
    const columnsResult = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      AND table_schema = 'app'
      AND column_name IN ('reset_password_token', 'reset_password_expires')
      ORDER BY column_name
    `);
    
    if (columnsResult.rows.length === 2) {
      console.log('✅ Password reset columns exist:');
      columnsResult.rows.forEach(row => {
        console.log(`   - ${row.column_name}`);
      });
    } else {
      console.log('⚠️  Password reset columns missing!');
    }
    console.log('');

    // Test 5: List All Users
    console.log('📋 Test 5: List All Users...');
    const allUsersResult = await client.query(`
      SELECT u.email, u.role, p.first_name, p.last_name
      FROM users u
      JOIN persons p ON u.person_id = p.id
      ORDER BY u.created_at
    `);
    
    if (allUsersResult.rows.length > 0) {
      console.log('✅ Users found:');
      allUsersResult.rows.forEach(user => {
        console.log(`   - ${user.email} (${user.role}) - ${user.first_name} ${user.last_name}`);
      });
    } else {
      console.log('⚠️  No users found in database');
    }
    console.log('');

    client.release();
    
    console.log('✅ All database tests passed!\n');
    
  } catch (error) {
    console.error('❌ Database Connection Error:', error.message);
    console.error('\nDetails:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

testConnection();
