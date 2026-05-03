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
    const client = await pool.connect();
    
    // Get Ganza Owen's person_id
    const userResult = await client.query(`
      SELECT u.id as user_id, u.email, u.person_id
      FROM users u
      WHERE u.email = 'ganzaowen23@gmail.com'
    `);
    
    console.log('\n=== GANZA OWEN ===');
    console.log('User ID:', userResult.rows[0].user_id);
    console.log('Email:', userResult.rows[0].email);
    console.log('Person ID:', userResult.rows[0].person_id);
    
    // Check notifications recipient_id
    const notifResult = await client.query(`
      SELECT DISTINCT recipient_id, COUNT(*) as count
      FROM notifications
      GROUP BY recipient_id
    `);
    
    console.log('\n=== NOTIFICATIONS BY RECIPIENT ===');
    notifResult.rows.forEach(row => {
      console.log(`Recipient ID: ${row.recipient_id} - Count: ${row.count}`);
    });
    
    // Check if there's a person with that recipient_id
    const recipientPersonId = notifResult.rows[0]?.recipient_id;
    if (recipientPersonId) {
      const personResult = await client.query(`
        SELECT id, first_name, last_name, email FROM persons WHERE id = $1
      `, [recipientPersonId]);
      
      console.log('\n=== PERSON WITH THAT RECIPIENT_ID ===');
      if (personResult.rows.length > 0) {
        console.log('Name:', personResult.rows[0].first_name, personResult.rows[0].last_name);
        console.log('Person ID:', personResult.rows[0].id);
      } else {
        console.log('No person found with that recipient_id');
      }
    }
    
    // Check if Ganza's person_id matches the notification recipient_id
    const ganzaPersonId = userResult.rows[0].person_id;
    const match = ganzaPersonId === recipientPersonId;
    console.log('\n=== MATCH CHECK ===');
    console.log('Ganza person_id:', ganzaPersonId);
    console.log('Notification recipient_id:', recipientPersonId);
    console.log('MATCH:', match ? 'YES ✓' : 'NO ✗');
    
    client.release();
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
