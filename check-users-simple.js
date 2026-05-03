import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'post123',
  database: 'uruti_hub'
});

async function checkUsers() {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        email,
        role,
        created_at,
        last_login
      FROM users
      ORDER BY created_at DESC
    `);
    
    console.log('\n=== USERS IN DATABASE ===\n');
    if (result.rows.length === 0) {
      console.log('No users found in database');
    } else {
      console.table(result.rows);
    }
    
    await pool.end();
  } catch (error) {
    console.error('Error connecting to database:', error.message);
    process.exit(1);
  }
}

checkUsers();
