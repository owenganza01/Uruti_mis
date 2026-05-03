import { pool } from './Backend/src/config/db.js';

async function checkUsers() {
  try {
    const result = await pool.query('SELECT email, role FROM users');
    console.log('Users in database:');
    console.table(result.rows);
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkUsers();
