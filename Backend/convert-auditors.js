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

async function convertAuditorsToNewRoles() {
  const client = await pool.connect();

  try {
    console.log('\n🔄 Converting Auditors to New Roles...\n');
    await client.query('BEGIN');

    // Mapping of auditors to new assignments
    const conversions = [
      { name: 'John Doe', email: 'john.doe@uruti.com', newRole: 'user', assignment: { type: 'Employment', employment: 'Full-time' } },
      { name: 'Sarah Smith', email: 'sarah.smith@uruti.com', newRole: 'user', assignment: { type: 'Employment', employment: 'Full-time' } },
      { name: 'Alex Brown', email: 'alex.brown@uruti.com', newRole: 'user', assignment: { type: 'Internship' } },
      { name: 'Mike Johnson', email: 'mike.johnson@uruti.com', newRole: 'user', assignment: { type: 'Internship' } },
      { name: 'Emma Wilson', email: 'emma.wilson@uruti.com', newRole: 'user', assignment: { type: 'Mentorship' } }
    ];

    // Get John Manager's person ID as supervisor
    const managerResult = await client.query(
      `SELECT u.person_id FROM users u WHERE u.email = 'john.manager@uruti.com'`
    );
    const managerId = managerResult.rows[0]?.person_id;
    
    if (!managerId) {
      throw new Error('John Manager not found - cannot assign supervisor');
    }

    console.log(`Found John Manager as supervisor: ${managerId}\n`);

    for (const conversion of conversions) {
      // Get user ID by email
      const userResult = await client.query(
        `SELECT u.id, u.person_id FROM users u WHERE u.email = $1`,
        [conversion.email]
      );

      if (userResult.rows.length === 0) {
        console.log(`❌ User ${conversion.name} (${conversion.email}) not found`);
        continue;
      }

      const userId = userResult.rows[0].id;
      const personId = userResult.rows[0].person_id;

      // 1. Update user role
      await client.query(
        `UPDATE users SET role = $1 WHERE id = $2`,
        [conversion.newRole, userId]
      );
      console.log(`✅ ${conversion.name}: Changed role from 'auditor' to '${conversion.newRole}'`);

      // 2. Check if assignment already exists
      const existingAssignment = await client.query(
        `SELECT id FROM assignments WHERE person_id = $1 AND assignment_type = $2`,
        [personId, conversion.assignment.type]
      );

      if (existingAssignment.rows.length > 0) {
        console.log(`   → Already has ${conversion.assignment.type} assignment, skipping...`);
      } else {
        // Create new assignment
        const employmentType = conversion.assignment.employment || null;
        await client.query(
          `INSERT INTO assignments (person_id, supervisor_id, assignment_type, employment_type, status, start_date, hours_per_week)
           VALUES ($1, $2, $3, $4, 'Active', CURRENT_DATE, 40)`,
          [personId, managerId, conversion.assignment.type, employmentType]
        );
        console.log(`   → Created ${conversion.assignment.type} assignment (supervised by John Manager)`);
      }
    }

    await client.query('COMMIT');
    console.log('\n✅ All conversions completed successfully!\n');

    // Summary
    console.log('📊 Summary of Changes:');
    console.log('  John Doe → Employee (Full-time)');
    console.log('  Sarah Smith → Employee (Full-time)');
    console.log('  Alex Brown → Intern');
    console.log('  Mike Johnson → Intern');
    console.log('  Emma Wilson → Mentorship Participant\n');

    client.release();
    await pool.end();
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

convertAuditorsToNewRoles();
