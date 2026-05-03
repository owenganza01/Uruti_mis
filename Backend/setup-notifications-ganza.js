import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

const api = axios.create({
  baseURL: 'http://localhost:3001/api/v1',
  validateStatus: () => true
});

(async () => {
  try {
    console.log('=== SETUP AND CREATE TEST NOTIFICATIONS ===\n');
    
    // Step 1: Set a test password for Ganza Owen
    console.log('Step 1: Setting test password for Ganza Owen...');
    const testPassword = 'Test123456';
    const hashedPassword = await bcrypt.hash(testPassword, 12);
    
    const client = await pool.connect();
    const updateRes = await client.query(
      `UPDATE users SET password_hash = $1 WHERE email = 'ganzaowen23@gmail.com'`,
      [hashedPassword]
    );
    client.release();
    
    console.log('✓ Password set to: Test123456\n');
    
    // Step 2: Login
    console.log('Step 2: Logging in as Ganza Owen...');
    const loginRes = await api.post('/auth/login', {
      email: 'ganzaowen23@gmail.com',
      password: testPassword
    });
    
    if (!loginRes.data.success) {
      console.error('✗ Login failed:', loginRes.data);
      process.exit(1);
    }
    
    // Support both response formats
    const token = loginRes.data.token || loginRes.data.data?.token;
    if (!token) {
      console.error('✗ No token in response:', loginRes.data);
      process.exit(1);
    }
    
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    console.log('✓ Logged in successfully\n');
    
    // Step 3: Create test notifications
    console.log('Step 3: Creating test notifications...');
    const notifRes = await api.post('/notifications/test');
    
    if (!notifRes.data.success) {
      console.error('✗ Failed to create notifications:', notifRes.data);
      process.exit(1);
    }
    
    console.log('✓ ' + notifRes.data.message + '\n');
    
    // Step 4: Fetch and display notifications
    console.log('Step 4: Fetching notifications...');
    const getRes = await api.get('/notifications?limit=20');
    
    const items = getRes.data.data.items;
    const unreadCount = getRes.data.data.unreadCount;
    
    console.log(`✓ Found ${items.length} notifications (${unreadCount} unread)\n`);
    console.log('=== NOTIFICATIONS FOR GANZA OWEN ===\n');
    
    items.forEach((notif, idx) => {
      const readStatus = notif.is_read ? '✓ Read' : '✉ Unread';
      console.log(`${idx + 1}. [${notif.type.toUpperCase()}] ${readStatus}`);
      console.log(`   Title: ${notif.title}`);
      console.log(`   Message: ${notif.message}`);
      console.log(`   Link: ${notif.link || 'N/A'}\n`);
    });
    
    console.log('✓ Test notifications created successfully!\n');
    console.log('📝 You can now:');
    console.log('   1. Check the Frontend web app (http://localhost:5174)');
    console.log('   2. Look for the notification bell in the top-right corner');
    console.log('   3. You should see these 4 test notifications\n');
    
    await pool.end();
    
  } catch (error) {
    console.error('Error:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
    process.exit(1);
  }
})();
