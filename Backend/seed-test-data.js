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
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function seedTestData() {
  const client = await pool.connect();
  
  try {
    console.log('\n🌱 Seeding Test Data...\n');
    await client.query('BEGIN');

    // Test password for all users: Test123456
    const hashedPassword = await bcrypt.hash('Test123456', 12);

    // Create Test Users
    console.log('👥 Creating test users...');
    const usersData = [
      { email: 'john.manager@gmail.com', firstName: 'John', lastName: 'Manager', role: 'manager', phone: '+1234567890' },
      { email: 'sarah.auditor@gmail.com', firstName: 'Sarah', lastName: 'Auditor', role: 'auditor', phone: '+1234567891' },
      { email: 'mike.developer@gmail.com', firstName: 'Mike', lastName: 'Developer', role: 'auditor', phone: '+1234567892' },
      { email: 'emma.designer@gmail.com', firstName: 'Emma', lastName: 'Designer', role: 'auditor', phone: '+1234567893' },
      { email: 'alex.tester@gmail.com', firstName: 'Alex', lastName: 'Tester', role: 'auditor', phone: '+1234567894' }
    ];

    const createdUsers = [];
    for (const userData of usersData) {
      // Check if user already exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1',
        [userData.email]
      );

      if (existingUser.rows.length > 0) {
        console.log(`  ⏭️  Skipping ${userData.email} (already exists)`);
        const userDetails = await client.query(
          'SELECT u.id, u.email, u.role, p.id as person_id FROM users u JOIN persons p ON u.person_id = p.id WHERE u.email = $1',
          [userData.email]
        );
        createdUsers.push(userDetails.rows[0]);
        continue;
      }

      // Create person
      const personResult = await client.query(
        `INSERT INTO persons (first_name, last_name, email, phone, status, onboarding_date)
         VALUES ($1, $2, $3, $4, 'Active', CURRENT_DATE)
         RETURNING id`,
        [userData.firstName, userData.lastName, userData.email, userData.phone]
      );

      // Create user
      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, role, person_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, role`,
        [userData.email, hashedPassword, userData.role, personResult.rows[0].id]
      );

      createdUsers.push({
        id: userResult.rows[0].id,
        email: userResult.rows[0].email,
        role: userResult.rows[0].role,
        person_id: personResult.rows[0].id
      });

      console.log(`  ✅ Created ${userData.email} (${userData.role})`);
    }

    // Create Test Projects
    console.log('\n📁 Creating test projects...');
    const projectsData = [
      {
        name: 'Website Redesign',
        description: 'Complete overhaul of company website with modern UI/UX',
        status: 'Active',
        startDate: '2026-01-15',
        endDate: '2026-04-30',
        budget: 75000
      },
      {
        name: 'Mobile App Development',
        description: 'Native iOS and Android mobile application',
        status: 'Active',
        startDate: '2026-02-01',
        endDate: '2026-06-30',
        budget: 120000
      },
      {
        name: 'Database Migration',
        description: 'Migrate from MySQL to PostgreSQL',
        status: 'Active',
        startDate: '2026-02-15',
        endDate: '2026-03-31',
        budget: 45000
      },
      {
        name: 'Security Audit',
        description: 'Comprehensive security audit and penetration testing',
        status: 'Planning',
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        budget: 30000
      },
      {
        name: 'API Documentation',
        description: 'Create comprehensive API documentation with examples',
        status: 'Completed',
        startDate: '2026-01-01',
        endDate: '2026-01-31',
        budget: 15000
      }
    ];

    const createdProjects = [];
    for (const projectData of projectsData) {
      const projectResult = await client.query(
        `INSERT INTO projects (name, description, status, start_date, end_date, budget, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, name, status`,
        [
          projectData.name,
          projectData.description,
          projectData.status,
          projectData.startDate,
          projectData.endDate,
          projectData.budget,
          createdUsers[0].person_id // owner_id refers to person_id, not user_id
        ]
      );

      createdProjects.push(projectResult.rows[0]);
      console.log(`  ✅ Created project: ${projectData.name} (${projectData.status})`);
    }

    // Assign users to projects
    console.log('\n👷 Assigning users to projects...');
    const assignments = [
      { projectIndex: 0, userIndex: 1, role: 'Developer' },
      { projectIndex: 0, userIndex: 2, role: 'Designer' },
      { projectIndex: 1, userIndex: 1, role: 'Lead Developer' },
      { projectIndex: 1, userIndex: 3, role: 'UI/UX Designer' },
      { projectIndex: 2, userIndex: 2, role: 'Database Engineer' },
      { projectIndex: 3, userIndex: 4, role: 'Security Analyst' },
      { projectIndex: 4, userIndex: 2, role: 'Technical Writer' }
    ];

    for (const assignment of assignments) {
      const project = createdProjects[assignment.projectIndex];
      const user = createdUsers[assignment.userIndex];

      await client.query(
        `INSERT INTO project_assignments (project_id, person_id, role, allocation_pct, start_date)
         VALUES ($1, $2, $3, $4, CURRENT_DATE)
         ON CONFLICT DO NOTHING`,
        [project.id, user.person_id, assignment.role, 100]
      );

      const userName = usersData[assignment.userIndex].firstName;
      console.log(`  ✅ Assigned ${userName} to ${project.name} as ${assignment.role}`);
    }

    await client.query('COMMIT');

    console.log('\n✅ Test data seeded successfully!\n');
    console.log('📊 Summary:');
    console.log(`  - Users created: ${createdUsers.length}`);
    console.log(`  - Projects created: ${createdProjects.length}`);
    console.log(`  - Assignments created: ${assignments.length}`);
    console.log('\n🔑 Test Login Credentials:');
    console.log('  Email: john.manager@gmail.com');
    console.log('  Password: Test123456');
    console.log('\n  (All test users have the same password: Test123456)\n');

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedTestData();
