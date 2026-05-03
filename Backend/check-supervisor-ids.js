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

async function checkSupervisorIds() {
  const client = await pool.connect();
  
  try {
    console.log('\n🔍 Analyzing supervisor IDs in assignments...\n');

    // First, let's check all unique supervisor_ids to see what we have
    const allSupervisors = await client.query(`
      SELECT DISTINCT a.supervisor_id, 
             COUNT(*) as count
      FROM assignments a
      WHERE a.supervisor_id IS NOT NULL
      GROUP BY a.supervisor_id
      ORDER BY count DESC
    `);

    console.log(`Found ${allSupervisors.rows.length} unique supervisor IDs:\n`);
    allSupervisors.rows.forEach((row, idx) => {
      console.log(`${idx + 1}. supervisor_id: "${row.supervisor_id}"`);
      console.log(`   Used in ${row.count} assignment(s)\n`);
    });

    // Find assignments with supervisor_ids that don't exist as valid persons
    console.log('\n\n🔗 Checking if supervisor IDs exist as persons...\n');
    
    for (const supervisor of allSupervisors.rows) {
      const supervisorId = supervisor.supervisor_id;
      
      // Try to find this person in the persons table
      const personCheck = await client.query(
        'SELECT id, first_name, last_name FROM persons WHERE id = $1',
        [supervisorId]
      );
      
      if (personCheck.rows.length === 0) {
        console.log(`❌ supervisor_id "${supervisorId}" does NOT exist in persons table`);
        
        // Find all assignments using this supervisor_id
        const assignmentsUsing = await client.query(`
          SELECT a.id, p.first_name || ' ' || p.last_name as "personName"
          FROM assignments a
          JOIN persons p ON a.person_id = p.id
          WHERE a.supervisor_id = $1
        `, [supervisorId]);
        
        console.log(`   Affects ${assignmentsUsing.rows.length} assignment(s):`);
        assignmentsUsing.rows.forEach(row => {
          console.log(`   - Assignment for: ${row.personName}`);
        });
      } else {
        const person = personCheck.rows[0];
        console.log(`✅ supervisor_id "${supervisorId}" exists: ${person.first_name} ${person.last_name}`);
      }
    }

    client.release();
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

checkSupervisorIds();
