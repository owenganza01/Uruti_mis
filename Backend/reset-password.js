import pg from 'pg';
import bcrypt from 'bcryptjs';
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
    const actualPassword = 'Imenahezzoh2.';
    
    console.log('🔐 Resetting password for Ganza Owen...\n');
    
    // Hash the password with same settings as auth controller
    const hashedPassword = await bcrypt.hash(actualPassword, 12);
    
    console.log('New password hash generated');
    
    // Update in database
    const client = await pool.connect();
    
    const res = await client.query(
      'UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING email',
      [hashedPassword, 'ganzaowen23@gmail.com']
    );
    
    if (res.rows.length === 0) {
      console.log('❌ User not found');
    } else {
      console.log('✓ Password updated for: ' + res.rows[0].email);
      console.log('\n📝 You can now log in with:');
      console.log('   Email: ganzaowen23@gmail.com');
      console.log('   Password: Imenahezzoh2.\n');
    }
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
