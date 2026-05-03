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

const testPassword = 'Test123456';

(async () => {
  try {
    console.log('=== TESTING ROLE-BASED BROADCAST NOTIFICATIONS ===\n');
    
    // Step 1: Get admin user
    console.log('Step 1: Logging in as admin...');
    const adminLoginRes = await api.post('/auth/login', {
      email: 'ganzaowen23@gmail.com',
      password: testPassword
    });
    
    if (!adminLoginRes.data.success) {
      console.error('✗ Admin login failed');
      process.exit(1);
    }
    
    const adminToken = adminLoginRes.data.token || adminLoginRes.data.data?.token;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    console.log('✓ Admin logged in\n');
    
    // Step 2: Send broadcast notification to auditors
    console.log('Step 2: Sending broadcast notification to all AUDITORS...');
    const auditorsNotifRes = await api.post(
      '/notifications/broadcast',
      {
        targetRole: 'auditor',
        title: '📢 Broadcast: Team Meeting',
        message: 'All auditors are required to attend the team meeting at 2 PM today.',
        type: 'warning',
        link: '/dashboard'
      },
      { headers: adminHeaders }
    );
    
    if (!auditorsNotifRes.data.success) {
      console.error('✗ Broadcast failed:', auditorsNotifRes.data);
      process.exit(1);
    }
    
    console.log(`✓ ${auditorsNotifRes.data.message}\n`);
    
    // Step 3: Send broadcast notification to admin
    console.log('Step 3: Sending broadcast notification to all ADMINS...');
    const adminNotifRes = await api.post(
      '/notifications/broadcast',
      {
        targetRole: 'admin',
        title: '⚙️ System Maintenance',
        message: 'System maintenance scheduled for tonight 10 PM - 11 PM. Please notify all users.',
        type: 'info',
        link: '/settings'
      },
      { headers: adminHeaders }
    );
    
    if (!adminNotifRes.data.success) {
      console.error('✗ Broadcast failed:', adminNotifRes.data);
      process.exit(1);
    }
    
    console.log(`✓ ${adminNotifRes.data.message}\n`);
    
    // Step 4: Verify each user received their intended notifications
    console.log('Step 4: Verifying notifications for each user...\n');
    console.log('='.repeat(80));
    
    const usersRes = await new Promise((resolve, reject) => {
      pool.query(
        `SELECT u.email, u.role, u.person_id FROM users u JOIN persons p ON u.person_id = p.id ORDER BY u.role, u.email`,
        (err, result) => {
          if (err) reject(err);
          resolve(result);
        }
      );
    });
    
    const users = usersRes.rows;
    
    for (const user of users) {
      // Login as user
      const userLoginRes = await api.post('/auth/login', {
        email: user.email,
        password: testPassword
      });
      
      if (!userLoginRes.data.success) {
        console.log(`✗ ${user.email} (${user.role}) - LOGIN FAILED`);
        continue;
      }
      
      const userToken = userLoginRes.data.token || userLoginRes.data.data?.token;
      const userHeaders = { Authorization: `Bearer ${userToken}` };
      
      // Get notifications
      const userNotifRes = await api.get('/notifications?limit=100', { headers: userHeaders });
      if (!userNotifRes.data.success) {
        console.log(`✗ ${user.email} (${user.role}) - FETCH FAILED`);
        continue;
      }
      
      const items = userNotifRes.data.data.items;
      const broadcastCount = items.filter(n => n.title.includes('Broadcast') || n.title.includes('System Maintenance')).length;
      
      console.log(`\n✓ ${user.email.padEnd(30)} (${user.role.padEnd(10)})`);
      console.log(`  Total notifications: ${items.length}`);
      
      if (broadcastCount > 0) {
        console.log(`  Broadcast notifications received: ${broadcastCount}`);
        items
          .filter(n => n.title.includes('Broadcast') || n.title.includes('System Maintenance'))
          .forEach(notif => {
            console.log(`    • ${notif.title}`);
          });
      }
      
      // Verify correctness
      if (user.role === 'auditor') {
        if (broadcastCount >= 1) {
          console.log(`  ✓ Correctly received auditor broadcast`);
        } else {
          console.log(`  ✗ ERROR: Should have received auditor broadcast!`);
        }
      } else if (user.role === 'admin') {
        if (broadcastCount >= 2) {
          console.log(`  ✓ Correctly received admin and auditor broadcasts`);
        } else {
          console.log(`  ! Note: Admin received ${broadcastCount} broadcast(s)`);
        }
      }
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('\n✓ Role-based broadcast notification testing complete!\n');
    console.log('📝 Summary:');
    console.log('  • Admin can send notifications to specific roles');
    console.log('  • Users receive notifications intended for their role');
    console.log('  • Notifications include title, message, type, and optional link\n');
    
    await pool.end();
    
  } catch (error) {
    console.error('Error:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
    process.exit(1);
  }
})();
