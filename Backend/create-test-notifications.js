import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  validateStatus: () => true
});

(async () => {
  try {
    console.log('=== CREATING TEST NOTIFICATIONS FOR GANZA OWEN ===\n');
    
    // Login first
    const loginRes = await api.post('/auth/login', {
      email: 'ganzaowen23@gmail.com',
      password: 'Admin@123'  // You'll need to verify this password
    });
    
    if (!loginRes.data.success) {
      console.error('Login failed:', loginRes.data);
      process.exit(1);
    }
    
    const token = loginRes.data.data.token;
    console.log('✓ Logged in as Ganza Owen');
    console.log('Token:', token.substring(0, 20) + '...\n');
    
    // Set auth header
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    
    // Call test notification endpoint
    const notifRes = await api.post('/notifications/test');
    
    console.log('Response:', notifRes.data);
    
    if (notifRes.data.success) {
      console.log('\n✓ Test notifications created successfully!');
      
      // Fetch notifications to verify
      const getRes = await api.get('/notifications');
      console.log('\n=== NOTIFICATIONS FOR GANZA OWEN ===');
      console.log('Total unread:', getRes.data.data.unreadCount);
      console.log('Notifications:');
      getRes.data.data.items.forEach((notif, idx) => {
        console.log(`${idx + 1}. [${notif.type.toUpperCase()}] ${notif.title}`);
        console.log(`   ${notif.message}`);
        console.log(`   Read: ${notif.is_read ? 'Yes' : 'No'}`);
      });
    }
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
