import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function createAdmin() {
  const client = await pool.connect();
  
  try {
    console.log('\n🔧 Create Admin Account with YOUR Email\n');
    
    // Get user's email
    const email = await question('Enter YOUR Gmail address: ');
    
    // Validate email format
    if (!email || !email.includes('@')) {
      console.log('❌ Invalid email format.');
      process.exit(1);
    }
    
    // Get first name
    const firstName = await question('Enter your first name: ');
    if (!firstName.trim()) {
      console.log('❌ First name is required.');
      process.exit(1);
    }
    
    // Get last name
    const lastName = await question('Enter your last name: ');
    if (!lastName.trim()) {
      console.log('❌ Last name is required.');
      process.exit(1);
    }
    
    // Get password
    const password = await question('Enter password (min 8 chars): ');
    if (password.length < 8) {
      console.log('❌ Password must be at least 8 characters.');
      process.exit(1);
    }
    
    console.log('\n🔄 Creating admin account...\n');
    
    await client.query('BEGIN');
    
    // 1. Delete existing admin if exists
    const existingAdmin = await client.query(
      "SELECT id FROM users WHERE role = 'admin'"
    );
    
    if (existingAdmin.rows.length > 0) {
      const continueUpdate = await question('⚠️  Admin account already exists. Replace it? (yes/no): ');
      if (continueUpdate.toLowerCase() !== 'yes') {
        console.log('❌ Cancelled.');
        process.exit(0);
      }
      
      await client.query("DELETE FROM users WHERE role = 'admin'");
      await client.query("DELETE FROM persons WHERE email IN (SELECT email FROM users WHERE role = 'admin')");
      console.log('🗑️  Deleted old admin account');
    }
    
    // 2. Check if person already exists with this email
    const existingPerson = await client.query(
      'SELECT id FROM persons WHERE email = $1',
      [email]
    );
    
    let personId;
    
    if (existingPerson.rows.length > 0) {
      personId = existingPerson.rows[0].id;
      // Update the person's name
      await client.query(
        'UPDATE persons SET first_name = $1, last_name = $2, status = $3 WHERE id = $4',
        [firstName, lastName, 'Active', personId]
      );
      console.log('✅ Updated existing person record');
    } else {
      // Create new person
      const personRes = await client.query(`
        INSERT INTO persons (first_name, last_name, email, status, onboarding_date)
        VALUES ($1, $2, $3, 'Active', CURRENT_DATE)
        RETURNING id
      `, [firstName, lastName, email]);
      personId = personRes.rows[0].id;
      console.log('✅ Created person record');
    }

    // 3. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // 4. Create admin user
    await client.query(`
      INSERT INTO users (person_id, email, password_hash, role)
      VALUES ($1, $2, $3, 'admin')
    `, [personId, email, hashedPassword]);
    
    await client.query('COMMIT');
    
    console.log('\n✅ Admin account created successfully!');
    console.log('\n🔐 Your Login Credentials:');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   Role: admin`);
    console.log('\n🌐 Login at: http://localhost:5174/login');
    console.log('\n⚠️  IMPORTANT: Save these credentials securely!\n');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    client.release();
    rl.close();
    await pool.end();
  }
}

createAdmin();
