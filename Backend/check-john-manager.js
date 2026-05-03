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
  const client = await pool.connect();
  
  try {
    console.log('\n🔍 Checking for "John Manager" records...\n');
    
    // Check persons table for John Manager
    const personResult = await client.query(
      `SELECT id, first_name, last_name, email 
       FROM persons 
       WHERE first_name ILIKE '%john%' OR last_name ILIKE '%manager%'
       ORDER BY created_at DESC`
    );
    
    console.log('Persons table records:');
    personResult.rows.forEach((row, idx) => {
      console.log(`${idx + 1}. ID: ${row.id}`);
      console.log(`   Name: ${row.first_name} ${row.last_name}`);
      console.log(`   Email: ${row.email}\n`);
    });
    
    // Check users table
    const userResult = await client.query(
      `SELECT u.id, u.email, u.role, p.first_name, p.last_name
       FROM users u
       LEFT JOIN persons p ON u.person_id = p.id
       WHERE u.email = 'john.manager@uruti.com'`
    );
    
    console.log('\nUsers table record:');
    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      console.log(`Email: ${user.email}`);
      console.log(`Role: ${user.role}`);
      console.log(`Person ID: (linked to person record above)`);
      console.log(`Person Name: ${user.first_name} ${user.last_name}`);
    }
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
})();
