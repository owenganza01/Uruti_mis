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

async function fixMalformedSupervisorIds() {
  const client = await pool.connect();
  
  try {
    console.log('\n🔍 Checking for malformed supervisor IDs...\n');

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
      console.log(`${idx + 1}. supervisor_id: ${row.supervisor_id}`);
      console.log(`   Used in ${row.count} assignment(s)\n`);
    });

    // Find assignments with supervisor_ids that don't exist as persons
    const orphanedAssignments = await client.query(`
      SELECT a.id, a.person_id, a.supervisor_id, 
             p.first_name || ' ' || p.last_name as "personName"
      FROM assignments a
      JOIN persons p ON a.person_id = p.id
      WHERE a.supervisor_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM persons WHERE persons.id = a.supervisor_id::uuid)
    `);

    console.log(`Found ${badAssignments.rows.length} assignments with malformed supervisor IDs:\n`);
    
    if (badAssignments.rows.length > 0) {
      badAssignments.rows.forEach((row, idx) => {
        console.log(`${idx + 1}. Assignment ID: ${row.id}`);
        console.log(`   Person: ${row.personName}`);
        console.log(`   Malformed supervisor_id: ${row.supervisor_id}`);
        console.log();
      });

      console.log('\n⚠️  RECOMMENDED FIX:\n');
      console.log('Option 1: Set malformed supervisor_ids to NULL (remove invalid references)');
      console.log('Option 2: Manually assign correct supervisors\n');

      // Show what UUIDs might be embedded in the malformed ID
      const sample = badAssignments.rows[0].supervisor_id;
      console.log('📋 Malformed ID analysis:');
      console.log(`   Full ID: ${sample}`);
      
      // Try to extract potential UUIDs
      const parts = sample.split(/[ :]+/);
      console.log(`   Possible UUIDs found: ${parts.length}`);
      parts.forEach((part, idx) => {
        if (part.length === 32) {
          // Could be UUID without dashes
          console.log(`   Part ${idx + 1}: ${part} (32 chars - could be UUID without dashes)`);
        } else if (part.length === 36) {
          // Could be full UUID
          console.log(`   Part ${idx + 1}: ${part} (36 chars - could be full UUID)`);
        }
      });
    } else {
      console.log('✅ No malformed supervisor IDs found!');
    }

    // Also check for supervisor_ids that reference non-existent persons
    console.log('\n\n🔍 Checking for supervisor IDs that reference non-existent persons...\n');
    
    const orphanedRefs = await client.query(`
      SELECT a.id, a.person_id, a.supervisor_id,
             p.first_name || ' ' || p.last_name as "personName"
      FROM assignments a
      JOIN persons p ON a.person_id = p.id
      WHERE a.supervisor_id IS NOT NULL
        AND a.supervisor_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND NOT EXISTS (SELECT 1 FROM persons WHERE id = a.supervisor_id)
    `);

    if (orphanedRefs.rows.length > 0) {
      console.log(`Found ${orphanedRefs.rows.length} assignments with non-existent supervisor references:\n`);
      orphanedRefs.rows.forEach((row, idx) => {
        console.log(`${idx + 1}. Assignment ID: ${row.id}`);
        console.log(`   Person: ${row.personName}`);
        console.log(`   Non-existent supervisor_id: ${row.supervisor_id}`);
        console.log();
      });
    } else {
      console.log('✅ All valid supervisor IDs reference existing persons!');
    }

    client.release();
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
}

fixMalformedSupervisorIds();
