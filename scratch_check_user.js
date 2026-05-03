import pg from 'pg';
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
  const email = 'ganzaowen23@gmail.com';
  const res = await pool.query('SELECT u.id, u.email, u.password_hash, u.role, p.first_name FROM users u JOIN persons p ON u.person_id = p.id WHERE u.email = $1', [email]);
  if (res.rows.length === 0) {
    console.log('User not found by exact email match. Let us check all users:');
    const all = await pool.query('SELECT u.email FROM users u');
    console.log('All user emails:', all.rows.map(r => r.email));
  } else {
    console.log('User found:', res.rows[0]);
  }
  process.exit(0);
}

run();
