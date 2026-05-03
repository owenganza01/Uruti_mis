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
  const client = await pool.connect();
  
  try {
    // Get the corrupted person record
    const result = await client.query(
      "SELECT id, first_name, last_name, email, phone, status FROM persons WHERE id = 'e39b44a5-64e4-4069-a1ac-754e066d3fe0'"
    );
    
    if (result.rows.length > 0) {
      const person = result.rows[0];
      console.log('\n🔴 CORRUPTED PERSON RECORD FOUND:\n');
      console.log(`ID:         ${person.id}`);
      console.log(`First Name: "${person.first_name}"`);
      console.log(`Last Name:  "${person.last_name}"`);
      console.log(`Email:      ${person.email}`);
      console.log(`Phone:      ${person.phone}`);
      console.log(`Status:     ${person.status}\n`);
      
      // Also check if there's a user account for this person
      const userResult = await client.query(
        'SELECT id, email, role FROM users WHERE person_id = $1',
        ['e39b44a5-64e4-4069-a1ac-754e066d3fe0']
      );
      
      if (userResult.rows.length > 0) {
        console.log('Associated User Account:');
        userResult.rows.forEach(user => {
          console.log(`  Email: ${user.email}`);
          console.log(`  Role: ${user.role}`);
        });
      }
    } else {
      console.log('Person not found');
    }
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    client.release();
    await pool.end();
    process.exit(1);
  }
})();
