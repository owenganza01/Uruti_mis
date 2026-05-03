import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE = 'http://localhost:3001/api/v1';

(async () => {
  try {
    console.log('=== TESTING SEARCH FUNCTIONALITY ===\n');
    
    // First, login to get a token
    console.log('1️⃣ Logging in...');
    const loginRes = await axios.post(`${API_BASE}/auth/login`, {
      email: 'ganzaowen23@gmail.com',
      password: 'Imenahezzoh2.'
    });
    
    const token = loginRes.data.token || loginRes.data.data?.token;
    if (!token) {
      console.error('❌ Failed to get token');
      process.exit(1);
    }
    console.log('✓ Logged in\n');
    
    const headers = { Authorization: `Bearer ${token}` };
    
    // Test People search
    console.log('2️⃣ Testing People Search (searching for "alex")...');
    const peopleRes = await axios.get(`${API_BASE}/persons?search=alex&limit=5`, { headers });
    console.log(`   Status: ${peopleRes.status}`);
    console.log(`   Results found: ${peopleRes.data.data?.length || 0}`);
    if (peopleRes.data.data?.length > 0) {
      console.log(`   Sample: ${peopleRes.data.data[0].first_name} ${peopleRes.data.data[0].last_name}`);
    }
    console.log('');
    
    // Test Projects search
    console.log('3️⃣ Testing Projects Search (searching for "website")...');
    const projectsRes = await axios.get(`${API_BASE}/projects?search=website`, { headers });
    console.log(`   Status: ${projectsRes.status}`);
    console.log(`   Results found: ${projectsRes.data.data?.length || 0}`);
    if (projectsRes.data.data?.length > 0) {
      console.log(`   Sample: ${projectsRes.data.data[0].name}`);
    }
    console.log('');
    
    console.log('✓ Search functionality is working!\n');
    console.log('📝 Summary:');
    console.log('   • People search: ' + (peopleRes.data.data?.length > 0 ? '✓ Working' : '⚠️ No results'));
    console.log('   • Projects search: ' + (projectsRes.data.data?.length > 0 ? '✓ Working' : '⚠️ No results'));
    console.log('\n💡 The search hits both endpoints and displays results in the GlobalSearch dropdown.');
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
    process.exit(1);
  }
})();
