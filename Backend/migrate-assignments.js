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

async function migrateAssignments() {
  const client = await pool.connect();
  
  try {
    console.log('\n🔄 Migrating assignments from corrupted person to correct person...\n');
    
    const corruptedPersonId = 'e39b44a5-64e4-4069-a1ac-754e066d3fe0';
    const validPersonId = 'f4729ec5-64a7-4a51-831a-14e0863868c4';
    
    // Start transaction
    await client.query('BEGIN');

    // Find assignments with corrupted person ID
    const assignmentsToFix = await client.query(
      `SELECT a.id, a.person_id, a.supervisor_id, 
              p.first_name || ' ' || p.last_name as personName
       FROM assignments a
       JOIN persons p ON a.person_id = p.id
       WHERE a.supervisor_id = $1`,
      [corruptedPersonId]
    );

    console.log(`Found ${assignmentsToFix.rows.length} assignment(s) to migrate:\n`);
    
    // Update each assignment
    for (const assignment of assignmentsToFix.rows) {
      console.log(`- Updating assignment for ${assignment.personName}`);
      console.log(`  From supervisor: ${corruptedPersonId}`);
      console.log(`  To supervisor:   ${validPersonId}\n`);
      
      await client.query(
        `UPDATE assignments SET supervisor_id = $1 WHERE id = $2`,
        [validPersonId, assignment.id]
      );
    }

    // Delete the corrupted person record
    console.log('\n🗑️  Deleting orphaned corrupted person record...\n');
    await client.query(
      `DELETE FROM persons WHERE id = $1`,
      [corruptedPersonId]
    );
    console.log(`✅ Deleted corrupted person record\n`);

    // Commit transaction
    await client.query('COMMIT');
    
    console.log('✅ Migration completed successfully!\n');
    console.log('Summary:');
    console.log(`  - Migrated ${assignmentsToFix.rows.length} assignment(s)`);
    console.log(`  - All supervisors now reference "John Manager" with correct data`);
    console.log(`  - Corrupted person record deleted\n`);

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

migrateAssignments();
