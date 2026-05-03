import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function seedMessagingData() {
  const client = await pool.connect();

  try {
    console.log('\n💬 Seeding Messaging Data...\n');
    await client.query('BEGIN');

    // Get all users
    const usersResult = await client.query(
      `SELECT id, email, person_id FROM users ORDER BY email LIMIT 10`
    );

    const users = usersResult.rows;
    console.log(`Found ${users.length} users for messaging`);

    if (users.length < 2) {
      console.log('❌ Not enough users to create conversations. Need at least 2 users.');
      await client.query('ROLLBACK');
      await pool.end();
      return;
    }

    // Create conversations and messages between different users
    const conversations = [];
    const sampleMessages = [
      'Hi! How are you doing?',
      'I wanted to discuss the project status.',
      'Can we schedule a meeting tomorrow?',
      'The design looks great! Thanks for the feedback.',
      'I completed the task we discussed.',
      'Let me know if you need anything else.',
      'Great work on the recent update!',
      'When would you be available for a call?',
      'I left some comments on the draft.',
      'Looking forward to hearing your thoughts.',
      'The deliverable is ready for review.',
      'Thanks for your help with this!',
    ];

    for (let i = 0; i < users.length - 1; i++) {
      const user1 = users[i];
      const user2 = users[i + 1];

      // Ensure user_a_id < user_b_id for the conversation uniqueness constraint
      const userA = user1.id < user2.id ? user1 : user2;
      const userB = user1.id < user2.id ? user2 : user1;

      try {
        // Create conversation
        const convResult = await client.query(
          `INSERT INTO conversations (user_a_id, user_b_id, created_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (user_a_id, user_b_id) DO UPDATE SET updated_at = NOW()
           RETURNING id`,
          [userA.id, userB.id]
        );

        const conversationId = convResult.rows[0].id;
        conversations.push(conversationId);

        // Create 3-5 sample messages for each conversation
        const messageCount = Math.floor(Math.random() * 3) + 3; // 3-5 messages
        let lastMessageId = null;
        let lastMessageAt = null;

        for (let j = 0; j < messageCount; j++) {
          const senderId = j % 2 === 0 ? userA.id : userB.id;
          const recipientId = senderId === userA.id ? userB.id : userA.id;
          const messageText = sampleMessages[Math.floor(Math.random() * sampleMessages.length)];
          
          // Space messages 5 minutes apart
          const messageTime = new Date(Date.now() - (messageCount - j - 1) * 5 * 60 * 1000);

          const msgResult = await client.query(
            `INSERT INTO messages (sender_id, recipient_id, content, created_at, is_read)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, created_at`,
            [senderId, recipientId, messageText, messageTime, j < messageCount - 1] // Last message unread
          );

          lastMessageId = msgResult.rows[0].id;
          lastMessageAt = msgResult.rows[0].created_at;
        }

        // Update conversation with last message info
        if (lastMessageId) {
          await client.query(
            `UPDATE conversations 
             SET last_message_id = $1, last_message_at = $2, updated_at = NOW()
             WHERE id = $3`,
            [lastMessageId, lastMessageAt, conversationId]
          );
        }

        console.log(`  ✅ Created conversation between ${user1.email} and ${user2.email}`);
      } catch (err) {
        if (err.code === '23505') {
          // Unique constraint violation - conversation already exists
          console.log(`  ⏭️  Conversation between ${user1.email} and ${user2.email} already exists`);
        } else {
          throw err;
        }
      }
    }

    await client.query('COMMIT');
    console.log(`\n✅ Messaging data seeded successfully!`);
    console.log(`📌 Created ${conversations.length} conversations with sample messages\n`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error seeding messaging data:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedMessagingData();
