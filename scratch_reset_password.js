import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, 'Backend/.env') });

const { Pool } = pg;
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function run() {
  const email = 'john.manager@uruti.com';
  const newPassword = 'Password123!';
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  
  await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hashedPassword, email]);
  
  console.log(`Password for ${email} has been reset to: ${newPassword}`);
  process.exit(0);
}

run();
