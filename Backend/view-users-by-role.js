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

async function viewUsersByRoleAndAssignment() {
  const client = await pool.connect();

  try {
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║        ORGANIZATION USERS BY ROLE AND ASSIGNMENT              ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    // 1. Users by Role
    console.log('📋 USERS BY ROLE:\n');
    console.log('─'.repeat(70));

    const roleResult = await client.query(`
      SELECT 
        u.role,
        COUNT(*) as count,
        STRING_AGG(p.first_name || ' ' || p.last_name, ', ') as names
      FROM users u
      JOIN persons p ON u.person_id = p.id
      GROUP BY u.role
      ORDER BY 
        CASE u.role
          WHEN 'admin' THEN 1
          WHEN 'manager' THEN 2
          WHEN 'auditor' THEN 3
          WHEN 'user' THEN 4
        END
    `);

    for (const row of roleResult.rows) {
      console.log(`\n${row.role.toUpperCase()}S (${row.count}):`);
      const names = row.names.split(', ');
      names.forEach(name => {
        console.log(`  • ${name}`);
      });
    }

    // 2. Users by Assignment Type
    console.log('\n\n📍 USERS BY ASSIGNMENT TYPE:\n');
    console.log('─'.repeat(70));

    const assignmentResult = await client.query(`
      SELECT 
        a.assignment_type,
        a.employment_type,
        COUNT(*) as count,
        STRING_AGG(DISTINCT p.first_name || ' ' || p.last_name, ', ') as names,
        STRING_AGG(DISTINCT s.first_name || ' ' || s.last_name, ', ') as supervisors
      FROM assignments a
      JOIN persons p ON a.person_id = p.id
      LEFT JOIN persons s ON a.supervisor_id = s.id
      WHERE a.status = 'Active'
      GROUP BY a.assignment_type, a.employment_type
      ORDER BY a.assignment_type, a.employment_type
    `);

    for (const row of assignmentResult.rows) {
      const title = row.assignment_type + 
        (row.employment_type ? ` (${row.employment_type})` : '');
      console.log(`\n${title.toUpperCase()} - Count: ${row.count}`);
      console.log(`  Assigned to: ${row.supervisors || 'Unassigned'}`);
      console.log(`  People:`);
      const names = row.names.split(', ').filter(n => n);
      names.forEach(name => {
        console.log(`    • ${name}`);
      });
    }

    // 3. Detailed view - Assignments with Supervisors
    console.log('\n\n👥 DETAILED ASSIGNMENTS (WITH SUPERVISORS):\n');
    console.log('─'.repeat(70));

    const detailedResult = await client.query(`
      SELECT 
        a.assignment_type,
        a.employment_type,
        a.status,
        p.first_name || ' ' || p.last_name as person_name,
        s.first_name || ' ' || s.last_name as supervisor_name,
        a.start_date,
        a.end_date,
        a.hours_per_week
      FROM assignments a
      JOIN persons p ON a.person_id = p.id
      LEFT JOIN persons s ON a.supervisor_id = s.id
      ORDER BY a.assignment_type, p.first_name, p.last_name
    `);

    let currentType = null;
    for (const row of detailedResult.rows) {
      if (row.assignment_type !== currentType) {
        currentType = row.assignment_type;
        console.log(`\n${row.assignment_type}:`);
      }

      console.log(`  ├─ ${row.person_name}`);
      console.log(`  │  Type: ${row.employment_type || 'N/A'}`);
      console.log(`  │  Status: ${row.status}`);
      console.log(`  │  Supervisor: ${row.supervisor_name || 'None'}`);
      console.log(`  │  Start: ${row.start_date}`);
      if (row.end_date) {
        console.log(`  │  End: ${row.end_date}`);
      }
      if (row.hours_per_week) {
        console.log(`  │  Hours/Week: ${row.hours_per_week}`);
      }
    }

    // 4. Summary Statistics
    console.log('\n\n📊 SUMMARY STATISTICS:\n');
    console.log('─'.repeat(70));

    const statsResult = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM users WHERE role = 'admin') as admins,
        (SELECT COUNT(*) FROM users WHERE role = 'manager') as managers,
        (SELECT COUNT(*) FROM users WHERE role = 'auditor') as auditors,
        (SELECT COUNT(*) FROM assignments WHERE assignment_type = 'Internship' AND status = 'Active') as active_interns,
        (SELECT COUNT(*) FROM assignments WHERE assignment_type = 'Mentorship' AND status = 'Active') as active_mentorship,
        (SELECT COUNT(*) FROM assignments WHERE assignment_type = 'Employment' AND status = 'Active') as active_employees,
        (SELECT COUNT(*) FROM assignments WHERE status = 'Pending') as pending_assignments
    `);

    const stats = statsResult.rows[0];
    console.log(`Total Users: ${stats.total_users}`);
    console.log(`  • Admins: ${stats.admins}`);
    console.log(`  • Managers: ${stats.managers}`);
    console.log(`  • Auditors: ${stats.auditors}`);
    console.log(`\nActive Assignments:`);
    console.log(`  • Interns: ${stats.active_interns}`);
    console.log(`  • Mentorship Program: ${stats.active_mentorship}`);
    console.log(`  • Employees: ${stats.active_employees}`);
    console.log(`  • Pending Approvals: ${stats.pending_assignments}`);

    console.log('\n' + '═'.repeat(70) + '\n');

    client.release();
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

viewUsersByRoleAndAssignment();
