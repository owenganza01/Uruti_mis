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
    console.log('=== VERIFYING BROADCAST NOTIFICATIONS IN DATABASE ===\n');
    
    const client = await pool.connect();
    
    // Get broadcast notifications by title
    const broadcastRes = await client.query(`
      SELECT n.id, n.title, n.message, n.type, COUNT(*) as total
      FROM notifications n
      WHERE n.title LIKE '%Broadcast%' OR n.title LIKE '%System Maintenance%'
      GROUP BY n.title, n.message, n.type, n.id
      ORDER BY n.title
    `);
    
    console.log('Broadcast Notifications Created:');
    console.log('================================\n');
    
    for (const notif of broadcastRes.rows) {
      // Get recipients for this notification
      const recipientsRes = await client.query(`
        SELECT p.email, u.role, COUNT(*) as count
        FROM notifications n
        JOIN persons p ON n.recipient_id = p.id
        JOIN users u ON u.person_id = p.id
        WHERE n.title = $1
        GROUP BY p.email, u.role
      `, [notif.title]);
      
      console.log(`📢 Title: ${notif.title}`);
      console.log(`   Message: ${notif.message}`);
      console.log(`   Type: ${notif.type}`);
      console.log(`   Recipients:`);
      
      recipientsRes.rows.forEach(r => {
        console.log(`     • ${r.email} (${r.role})`);
      });
      console.log('');
    }
    
    // Summary
    const summaryRes = await client.query(`
      SELECT 
        COUNT(*) as total_notifications,
        COUNT(DISTINCT recipient_id) as unique_recipients,
        COUNT(DISTINCT title) as unique_broadcasts
      FROM notifications
      WHERE title LIKE '%Broadcast%' OR title LIKE '%System Maintenance%'
    `);
    
    const summary = summaryRes.rows[0];
    console.log('Summary:');
    console.log('========');
    console.log(`Total broadcast notifications: ${summary.total_notifications}`);
    console.log(`Unique recipients: ${summary.unique_recipients}`);
    console.log(`Unique broadcast titles: ${summary.unique_broadcasts}\n`);
    
    // Recipients breakdown
    const recipientBreakdownRes = await client.query(`
      SELECT 
        u.role,
        COUNT(DISTINCT n.recipient_id) as user_count,
        COUNT(n.id) as notification_count
      FROM notifications n
      JOIN persons p ON n.recipient_id = p.id
      JOIN users u ON u.person_id = p.id
      WHERE n.title LIKE '%Broadcast%' OR n.title LIKE '%System Maintenance%'
      GROUP BY u.role
      ORDER BY user_count DESC
    `);
    
    console.log('Recipients by Role:');
    console.log('===================');
    recipientBreakdownRes.rows.forEach(row => {
      console.log(`${row.role.padEnd(15)} - ${row.user_count} user(s) - ${row.notification_count} notification(s)`);
    });
    
    console.log('\n✓ Broadcast notifications verified in database!\n');
    
    client.release();
    await pool.end();
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
