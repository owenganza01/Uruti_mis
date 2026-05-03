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
    console.log('=== CHECKING REPORTS DATA ===\n');
    
    const client = await pool.connect();
    
    // Check Ganza Owen's ID
    const adminRes = await client.query(
      'SELECT id, first_name, last_name FROM persons WHERE email = $1',
      ['ganzaowen23@gmail.com']
    );
    
    const adminId = adminRes.rows[0]?.id;
    console.log('Admin (Ganza Owen) ID:', adminId);
    console.log('');
    
    // Check assignments where Ganza is supervisor
    const assignRes = await client.query(`
      SELECT COUNT(*) as count
      FROM assignments
      WHERE supervisor_id = $1 AND status = 'Active'
    `, [adminId]);
    
    console.log('✓ Active assignments where Ganza is supervisor:', assignRes.rows[0].count);
    
    // Check time logs for this week
    const timeLogRes = await client.query(`
      SELECT COUNT(*) as count
      FROM time_logs
      WHERE date >= CURRENT_DATE - INTERVAL '7 days'
    `);
    
    console.log('✓ Time logs from past week:', timeLogRes.rows[0].count);
    
    // Check all assignments
    const allAssignRes = await client.query(`
      SELECT COUNT(*) as count FROM assignments WHERE status = 'Active'
    `);
    
    console.log('✓ Total active assignments:', allAssignRes.rows[0].count);
    
    // Check all time logs
    const allTimeRes = await client.query(`
      SELECT COUNT(*) as count FROM time_logs
    `);
    
    console.log('✓ Total time logs:', allTimeRes.rows[0].count);
    
    console.log('\n📝 Analysis:');
    
    if (assignRes.rows[0].count === 0) {
      console.log('   ⚠️  No assignments where you are supervisor');
      console.log('   → Need to create assignments with you as supervisor');
    }
    
    if (timeLogRes.rows[0].count === 0) {
      console.log('   ⚠️  No time logs from this week');
      console.log('   → Need to create time log entries');
    }
    
    if (assignRes.rows[0].count === 0 || timeLogRes.rows[0].count === 0) {
      console.log('\n💡 How to generate report data:');
      console.log('   1. Create assignments (people assigned to you as their supervisor)');
      console.log('   2. Create time logs for those people this week');
      console.log('   3. Then reports will show team activity automatically\n');
    }
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
