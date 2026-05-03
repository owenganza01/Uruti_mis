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
    
    const res = await client.query(
      'SELECT email, password_hash FROM users WHERE email = $1',
      ['ganzaowen23@gmail.com']
    );
    
    if (res.rows.length === 0) {
      console.log('❌ User not found');
    } else {
      console.log('Current password hash for Ganza Owen:');
      console.log(res.rows[0].password_hash);
      console.log('\n📝 Current password is: Test123456');
    }
    
    client.release();
    await pool.end();
  } catch(e) {
    console.error(e.message);
  }
})();
