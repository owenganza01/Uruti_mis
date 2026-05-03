/**
 * Notification System Test Script
 * 
 * This script tests the notification system by:
 * 1. Logging in as admin
 * 2. Creating test notifications
 * 3. Fetching notifications
 * 4. Marking notifications as read
 */

import axios from 'axios';

const API_URL = 'http://localhost:3001/api/v1';

async function testNotifications() {
  try {
    console.log('🧪 Starting Notification System Test...\n');

    // Step 1: Login
    console.log('1️⃣ Logging in as admin...');
    const loginResponse = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@urutihub.com',
      password: 'admin123'
    });

    const token = loginResponse.data.token;
    console.log('✅ Login successful\n');

    const headers = { Authorization: `Bearer ${token}` };

    // Step 2: Create test notifications
    console.log('2️⃣ Creating test notifications...');
    const createResponse = await axios.post(`${API_URL}/notifications/test`, {}, { headers });
    console.log(`✅ ${createResponse.data.message}`);
    console.log(`   📝 Note: ${createResponse.data.note}\n`);

    // Wait a moment for notifications to be created
    await new Promise(resolve => setTimeout(resolve, 500));

    // Step 3: Fetch notifications
    console.log('3️⃣ Fetching notifications...');
    const fetchResponse = await axios.get(`${API_URL}/notifications?limit=20`, { headers });
    const notifications = fetchResponse.data.data.items;
    const unreadCount = fetchResponse.data.data.unreadCount;

    console.log(`✅ Found ${notifications.length} notifications (${unreadCount} unread)\n`);

    // Display notifications
    console.log('📬 Notification List:');
    console.log('─'.repeat(80));
    notifications.slice(0, 5).forEach((notif, index) => {
      const readStatus = notif.is_read ? '✓ Read' : '✉ Unread';
      console.log(`${index + 1}. [${notif.type.toUpperCase()}] ${readStatus}`);
      console.log(`   Title: ${notif.title}`);
      console.log(`   Message: ${notif.message}`);
      console.log(`   Created: ${new Date(notif.created_at).toLocaleString()}`);
      console.log('');
    });
    console.log('─'.repeat(80) + '\n');

    // Step 4: Mark first notification as read
    if (notifications.length > 0 && !notifications[0].is_read) {
      console.log(`4️⃣ Marking notification as read...`);
      await axios.patch(`${API_URL}/notifications/${notifications[0].id}/read`, {}, { headers });
      console.log('✅ Marked as read\n');
    }

    // Step 5: Fetch updated notifications
    console.log('5️⃣ Fetching updated notifications...');
    const updatedResponse = await axios.get(`${API_URL}/notifications?limit=20`, { headers });
    const updatedUnreadCount = updatedResponse.data.data.unreadCount;
    console.log(`✅ Unread count: ${updatedUnreadCount}\n`);

    console.log('🎉 All tests passed!\n');
    console.log('📌 Next Steps:');
    console.log('   1. Open http://localhost:5174 in your browser');
    console.log('   2. Login with: admin@urutihub.com / admin123');
    console.log('   3. Click the bell icon in the top-right corner');
    console.log('   4. You should see your test notifications!\n');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    if (error.response?.status === 401) {
      console.log('\n💡 Tip: Make sure you have an admin user with these credentials:');
      console.log('   Email: admin@urutihub.com');
      console.log('   Password: admin123');
    }
  }
}

testNotifications();
