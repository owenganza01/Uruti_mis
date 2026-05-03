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

async function fixCorruptedData() {
  const client = await pool.connect();
  
  try {
    console.log('\n🔧 Fixing corrupted person data...\n');
    
    const corruptedPersonId = 'e39b44a5-64e4-4069-a1ac-754e066d3fe0';
    const validPersonId = 'f4729ec5-64a7-4a51-831a-14e0863868c4';
    
    // Start transaction
    await client.query('BEGIN');

    // Step 1: Check current state
    console.log('1️⃣  Current state:');
    const userResult = await client.query(
      `SELECT id, email, person_id FROM users WHERE email = 'john.manager@uruti.com'`
    );
    const userId = userResult.rows[0].id;
    console.log(`   User john.manager@uruti.com is linked to person: ${userResult.rows[0].person_id}`);
    
    // Step 2: Check if corrupted person is used elsewhere
    console.log('\n2️⃣  Checking if corrupted person is used in other records...');
    
    const assignmentCheck = await client.query(
      `SELECT COUNT(*) as count FROM assignments WHERE supervisor_id = $1 OR person_id = $1`,
      [corruptedPersonId]
    );
    console.log(`   Assignments: ${assignmentCheck.rows[0].count}`);
    
    // Step 3: Update user to link to valid person
    console.log('\n3️⃣  Updating user to link to valid person record...');
    await client.query(
      `UPDATE users SET person_id = $1 WHERE id = $2`,
      [validPersonId, userId]
    );
    console.log(`   ✅ User now linked to person: ${validPersonId}`);
    
    // Step 4: Show the delete warning
    console.log('\n4️⃣  Corrupted person record status:');
    const corruptedPersonCheck = await client.query(
      `SELECT id, first_name, last_name FROM persons WHERE id = $1`,
      [corruptedPersonId]
    );
    
    if (corruptedPersonCheck.rows.length > 0) {
      console.log(`   ⚠️  Corrupted person record still exists (orphaned)`);
      console.log(`   ID: ${corruptedPersonId}`);
      console.log(`   Name: ${corruptedPersonCheck.rows[0].first_name} ${corruptedPersonCheck.rows[0].last_name}`);
      console.log(`\n   Note: This record can be deleted if not referenced by any cascading relationships.`);
      console.log(`   To delete it, run: DELETE FROM persons WHERE id = '${corruptedPersonId}';`);
    }
    
    // Commit transaction
    await client.query('COMMIT');
    
    console.log('\n✅ Fix applied successfully!\n');
    console.log('Summary:');
    console.log(`  - User john.manager@uruti.com now linked to valid John Manager record`);
    console.log(`  - Assignments will now show correct supervisor name: John Manager`);
    console.log(`  - Corrupted person record can be deleted manually if needed\n`);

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

fixCorruptedData();
