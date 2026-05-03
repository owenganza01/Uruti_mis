import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function setupMessagingDemo() {
  const client = await pool.connect();

  try {
    console.log('\n👥 Setting up messaging demo data...\n');
    await client.query('BEGIN');

    // Test password for all users: Test123456
    const hashedPassword = await bcrypt.hash('Test123456', 12);

    // Sample users to create
    const testUsers = [
      { email: 'john.doe@uruti.com', firstName: 'John', lastName: 'Doe', phone: '+1234567890' },
      { email: 'sarah.smith@uruti.com', firstName: 'Sarah', lastName: 'Smith', phone: '+1234567891' },
      { email: 'mike.johnson@uruti.com', firstName: 'Mike', lastName: 'Johnson', phone: '+1234567892' },
      { email: 'emma.wilson@uruti.com', firstName: 'Emma', lastName: 'Wilson', phone: '+1234567893' },
      { email: 'alex.brown@uruti.com', firstName: 'Alex', lastName: 'Brown', phone: '+1234567894' }
    ];

    console.log('Creating test users (if not already exist)...');
    const createdUserIds = [];

    for (const userData of testUsers) {
      // Check if user exists
      const existingUser = await client.query(
        'SELECT u.id FROM users u WHERE u.email = $1',
        [userData.email]
      );

      if (existingUser.rows.length > 0) {
        console.log(`  ⏭️  ${userData.firstName} ${userData.lastName} already exists`);
        createdUserIds.push(existingUser.rows[0].id);
        continue;
      }

      // Create person record
      const personResult = await client.query(
        `INSERT INTO persons (first_name, last_name, email, phone, status, onboarding_date)
         VALUES ($1, $2, $3, $4, 'Active', CURRENT_DATE)
         RETURNING id`,
        [userData.firstName, userData.lastName, userData.email, userData.phone]
      );

      // Create user record
      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, role, person_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [userData.email, hashedPassword, 'auditor', personResult.rows[0].id]
      );

      createdUserIds.push(userResult.rows[0].id);
      console.log(`  ✅ Created ${userData.firstName} ${userData.lastName}`);
    }

    console.log(`\n✅ Total users available: ${createdUserIds.length + 1} (including Ganza Owen)\n`);

    // Get Ganza Owen's ID (the admin/current user)
    const adminResult = await client.query(
      `SELECT u.id FROM users u WHERE u.email LIKE '%ganza%' OR u.email LIKE '%admin%' LIMIT 1`
    );

    if (adminResult.rows.length === 0) {
      throw new Error('Admin user not found');
    }

    const adminId = adminResult.rows[0].id;

    // Create conversations between admin and other users
    console.log('Creating conversations with sample messages...\n');

    const sampleMessages = [
      'Hi! How are you doing today?',
      'Did you get a chance to review the project proposal?',
      'Let\'s schedule a meeting to discuss this.',
      'Great work on the recent deliverable!',
      'I have some feedback on your work.',
      'When are you available for a call?',
      'Thanks for the quick turnaround!',
      'Looking forward to hearing your thoughts.',
      'The design looks fantastic!',
      'Can we sync up on next week\'s plan?'
    ];

    for (let i = 0; i < createdUserIds.length; i++) {
      const otherUserId = createdUserIds[i];
      
      // Ensure consistent ordering for user_a_id and user_b_id
      const userA = adminId < otherUserId ? adminId : otherUserId;
      const userB = adminId < otherUserId ? otherUserId : adminId;

      try {
        // Check if conversation exists
        const convCheck = await client.query(
          'SELECT id FROM conversations WHERE user_a_id = $1 AND user_b_id = $2',
          [userA, userB]
        );

        if (convCheck.rows.length > 0) {
          console.log(`  ⏭️  Conversation with user ${i + 1} already exists`);
          continue;
        }

        // Create conversation
        const convResult = await client.query(
          `INSERT INTO conversations (user_a_id, user_b_id, created_at)
           VALUES ($1, $2, NOW())
           RETURNING id`,
          [userA, userB]
        );

        const conversationId = convResult.rows[0].id;

        // Create 2-4 sample messages
        const messageCount = Math.floor(Math.random() * 3) + 2;
        let lastMessageId = null;
        let lastMessageAt = null;

        for (let j = 0; j < messageCount; j++) {
          // Alternate between admin and other user
          const senderId = j % 2 === 0 ? adminId : otherUserId;
          const recipientId = senderId === adminId ? otherUserId : adminId;
          const messageText = sampleMessages[Math.floor(Math.random() * sampleMessages.length)];
          
          // Space messages 10 minutes apart
          const messageTime = new Date(Date.now() - (messageCount - j - 1) * 10 * 60 * 1000);

          const msgResult = await client.query(
            `INSERT INTO messages (sender_id, recipient_id, content, created_at, is_read)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, created_at`,
            [senderId, recipientId, messageText, messageTime, j < messageCount - 1]
          );

          lastMessageId = msgResult.rows[0].id;
          lastMessageAt = msgResult.rows[0].created_at;
        }

        // Update conversation with last message
        if (lastMessageId) {
          await client.query(
            `UPDATE conversations 
             SET last_message_id = $1, last_message_at = $2
             WHERE id = $3`,
            [lastMessageId, lastMessageAt, conversationId]
          );
        }

        console.log(`  ✅ Created conversation with user ${i + 1}`);
      } catch (err) {
        console.error(`  ❌ Error with user ${i + 1}:`, err.message);
      }
    }

    await client.query('COMMIT');
    console.log('\n✅ Demo data setup complete!\n');
    console.log('📊 Summary:');
    console.log(`   - Created ${createdUserIds.length} test users`);
    console.log(`   - Created conversations with sample messages`);
    console.log(`   - Ready to test messaging features\n`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error setting up demo data:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

setupMessagingDemo();
