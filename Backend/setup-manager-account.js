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
    console.log('=== MANAGER LOGIN SETUP ===\n');
    
    const client = await pool.connect();
    
    // Check if John Manager exists
    const existingRes = await client.query(
      'SELECT u.id, u.email, p.first_name, p.last_name, u.role FROM users u JOIN persons p ON u.person_id = p.id WHERE p.first_name = $1 AND p.last_name = $2',
      ['John', 'Manager']
    );
    
    let email, password;
    
    if (existingRes.rows.length > 0) {
      console.log('✓ Found existing user: John Manager');
      const user = existingRes.rows[0];
      console.log(`  Email: ${user.email}`);
      console.log(`  Role: ${user.role}\n`);
      
      // Update password
      password = 'Manager@123';
      const hashedPassword = await bcrypt.hash(password, 12);
      
      await client.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [hashedPassword, user.id]
      );
      
      email = user.email;
      console.log('✓ Password updated to: Manager@123\n');
    } else {
      console.log('✓ John Manager not found, creating new manager account...\n');
      
      // Create person
      const personRes = await client.query(`
        INSERT INTO persons (first_name, last_name, email, phone, status, onboarding_date)
        VALUES ($1, $2, $3, $4, 'Active', CURRENT_DATE)
        RETURNING id
      `, ['John', 'Manager', 'john.manager@uruti.com', '+1-555-0100']);
      
      const personId = personRes.rows[0].id;
      
      // Create user with manager role
      password = 'Manager@123';
      const hashedPassword = await bcrypt.hash(password, 12);
      
      await client.query(
        'INSERT INTO users (person_id, email, password_hash, role) VALUES ($1, $2, $3, $4)',
        [personId, 'john.manager@uruti.com', hashedPassword, 'manager']
      );
      
      email = 'john.manager@uruti.com';
      console.log('✓ Created new manager account\n');
    }
    
    // Now create some assignments to test reports
    console.log('Setting up test data for manager reports...\n');
    
    // Get John Manager's person_id
    const managerRes = await client.query(
      'SELECT u.person_id FROM users u WHERE u.email = $1',
      [email]
    );
    
    const managerId = managerRes.rows[0].person_id;
    
    // Get some auditors to assign to John Manager
    const auditorsRes = await client.query(`
      SELECT p.id FROM persons p
      JOIN users u ON u.person_id = p.id
      WHERE u.role = 'auditor'
      LIMIT 2
    `);
    
    const auditors = auditorsRes.rows;
    
    if (auditors.length > 0) {
      // Delete existing assignments for this supervisor
      await client.query(
        'DELETE FROM assignments WHERE supervisor_id = $1',
        [managerId]
      );
      
      // Create new assignments
      for (const auditor of auditors) {
        await client.query(`
          INSERT INTO assignments (person_id, supervisor_id, assignment_type, employment_type, status, start_date, hours_per_week)
          VALUES ($1, $2, 'Employment', 'Full-time', 'Active', CURRENT_DATE, 40)
          ON CONFLICT DO NOTHING
        `, [auditor.id, managerId]);
      }
      
      console.log(`✓ Assigned ${auditors.length} auditor(s) to John Manager\n`);
    }
    
    // Get some time logs for current week
    const timeLogsRes = await client.query(`
      SELECT COUNT(*) as count FROM time_logs
      WHERE date >= CURRENT_DATE - INTERVAL '7 days'
        AND person_id IN (SELECT person_id FROM assignments WHERE supervisor_id = $1)
    `, [managerId]);
    
    console.log('📝 Manager Account Summary:');
    console.log('==========================');
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log(`Role: manager`);
    console.log(`Assignment active: (2 auditors)`);
    console.log(`Time logs this week: ${timeLogsRes.rows[0].count}`);
    console.log('\n✓ You can now log in as John Manager to test manager features!\n');
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
