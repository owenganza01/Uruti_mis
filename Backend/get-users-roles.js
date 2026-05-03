import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

(async () => {
  try {
    const client = await pool.connect();
    
    // Query all users with their roles
    const result = await client.query(`
      SELECT 
        u.id,
        u.email,
        u.role,
        p.first_name,
        p.last_name,
        p.status
      FROM users u
      JOIN persons p ON u.person_id = p.id
      ORDER BY u.role, u.email
    `);
    
    console.log('\n=== ALL USERS AND ROLES ===\n');
    if (result.rows.length === 0) {
      console.log('No users found.');
    } else {
      console.log(`Found ${result.rows.length} users:\n`);
      result.rows.forEach((row, index) => {
        console.log(`${index + 1}. ${row.first_name} ${row.last_name}`);
        console.log(`   Email: ${row.email}`);
        console.log(`   Role: ${row.role}`);
        console.log(`   Status: ${row.status}\n`);
      });
    }
    
    // Summary by role
    const roleCount = await client.query(`
      SELECT role, COUNT(*) as count
      FROM users
      GROUP BY role
      ORDER BY count DESC
    `);
    
    console.log('=== SUMMARY BY ROLE ===\n');
    roleCount.rows.forEach(row => {
      console.log(`${row.role}: ${row.count} user(s)`);
    });
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
