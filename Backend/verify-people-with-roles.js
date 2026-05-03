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

async function verifyPeopleWithRoles() {
  const client = await pool.connect();

  try {
    console.log('\n✅ Verifying People with User Roles...\n');
    
    // Get all persons with their associated user roles
    const result = await client.query(`
      SELECT 
        p.id,
        p.first_name || ' ' || p.last_name as name,
        u.role,
        p.status
      FROM persons p
      LEFT JOIN users u ON u.person_id = p.id
      ORDER BY p.first_name, p.last_name
    `);

    console.log('Person → Role Mapping:\n');
    console.log('─'.repeat(60));
    
    result.rows.forEach(row => {
      const role = row.role ? row.role.toUpperCase() : 'NO ROLE';
      const status = row.status === 'Active' ? '✓' : '✗';
      console.log(`${status} ${row.name.padEnd(25)} → ${role}`);
    });

    console.log('\n' + '─'.repeat(60));
    console.log(`\nTotal people: ${result.rows.length}`);
    console.log(`People with roles: ${result.rows.filter(r => r.role).length}`);

    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

verifyPeopleWithRoles();
