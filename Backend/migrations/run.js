import fs from 'fs';
import path from 'path';
import pg from 'pg';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const { Pool } = pg;
const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'uruti_hub',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  ssl: isProduction && process.env.DB_SSL !== 'false' ? { rejectUnauthorized: false } : false,
});

// Ordered list of migration files — ADD NEW ONES AT THE BOTTOM ONLY.
// Never reorder or rename an existing entry after it has been applied.
const MIGRATIONS = [
  { name: '001_schema',            file: 'schema.sql' },
  { name: '002_audit_logs',        file: 'add-audit-logs-table.sql' },
  { name: '003_documents',         file: 'add-documents-table.sql' },
  { name: '004_system_config',     file: 'add-system-config-table.sql' },
  { name: '005_notifications',     file: 'add-notifications-table.sql' },
  { name: '006_password_reset',    file: 'add-password-reset.sql' },
  { name: '007_user_preferences',  file: 'add-user-preferences.sql' },
  { name: '008_messaging',         file: 'add-messaging-tables.sql' },
  { name: '009_fix_education',     file: 'fix-education-column.sql' },
  { name: '010_increase_varchar',  file: 'increase-varchar-limits.sql' },
  { name: '011_chat_groups',       file: 'add-chat-groups-tables.sql' },
  // Add new migrations here ↓
];

async function ensureTrackingTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        VARCHAR(255) PRIMARY KEY,
      applied_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      checksum    VARCHAR(64)
    )
  `);
}

async function getAppliedMigrations(client) {
  const result = await client.query('SELECT name FROM schema_migrations');
  return new Set(result.rows.map(r => r.name));
}

async function applyMigration(client, name, sql) {
  // Each migration in its own savepoint so one failure doesn't roll back all
  await client.query(`SAVEPOINT "${name}"`);
  try {
    await client.query(sql);
    await client.query(
      `INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
      [name]
    );
    await client.query(`RELEASE SAVEPOINT "${name}"`);
    console.log(`  ✅ Applied: ${name}`);
  } catch (err) {
    await client.query(`ROLLBACK TO SAVEPOINT "${name}"`);
    throw new Error(`Migration "${name}" failed: ${err.message}`);
  }
}

async function seedAdmin(client) {
  const adminCheck = await client.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (adminCheck.rowCount > 0) {
    console.log('  ⏭️  Admin already exists — skipping seed');
    return;
  }

  console.log('  🌱 Seeding initial admin user...');
  const personRes = await client.query(`
    INSERT INTO persons (first_name, last_name, email, status, onboarding_date)
    VALUES ('System', 'Admin', 'admin@urutihub.com', 'Active', CURRENT_DATE)
    RETURNING id
  `);
  const personId = personRes.rows[0].id;

  // bcrypt hash for 'admin123' — change password immediately after first login
  const hashedPassword = '$2a$10$PhGXlzDjShqRwO7VbMg1UegYAj0W/V6e0FAJc94ZuGhXTVLnGrQAO';
  await client.query(
    `INSERT INTO users (person_id, email, password_hash, role)
     VALUES ($1, 'admin@urutihub.com', $2, 'admin')`,
    [personId, hashedPassword]
  );
  console.log('  ✅ Admin created: admin@urutihub.com / admin123');
  console.log('  ⚠️  Change this password immediately after first login!');
}

async function runMigrations() {
  console.log('\n🚀 Starting migrations...\n');

  // Verify we can actually connect before doing anything
  let client;
  try {
    client = await pool.connect();
  } catch (err) {
    console.error('❌ Cannot connect to database:', err.message);
    console.error('   Check DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in your .env\n');
    process.exit(1);
  }

  try {
    await client.query('BEGIN');

    // Make sure the tracking table exists
    await ensureTrackingTable(client);
    const applied = await getAppliedMigrations(client);

    let ranCount = 0;
    let skippedCount = 0;

    for (const { name, file } of MIGRATIONS) {
      if (applied.has(name)) {
        console.log(`  ⏭️  Skipped (already applied): ${name}`);
        skippedCount++;
        continue;
      }

      const filePath = path.join(__dirname, file);
      if (!fs.existsSync(filePath)) {
        console.warn(`  ⚠️  File not found, skipping: ${file}`);
        skippedCount++;
        continue;
      }

      const sql = fs.readFileSync(filePath, 'utf8');
      await applyMigration(client, name, sql);
      ranCount++;
    }

    // Seed admin after schema is guaranteed to exist
    await seedAdmin(client);

    await client.query('COMMIT');

    console.log(`\n🎉 Done. ${ranCount} applied, ${skippedCount} skipped.\n`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Migration failed — rolled back:\n  ', err.message, '\n');
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations();