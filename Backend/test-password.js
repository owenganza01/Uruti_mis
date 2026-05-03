import bcrypt from 'bcryptjs';

const testPassword = 'Test123456';
const storedHash = '$2a$12$NfvuRGnw2hyAMCAqG3gSnOztPAUqfrTgfCMtCte6qeJgyJ8YedT5u';

(async () => {
  try {
    const isValid = await bcrypt.compare(testPassword, storedHash);
    
    console.log('Testing password: Test123456');
    console.log('Stored hash: ' + storedHash);
    console.log('\n✓ Password matches: ' + (isValid ? 'YES ✓' : 'NO ✗'));
    
    if (!isValid) {
      console.log('\n⚠️  Password mismatch detected!');
      console.log('Generating new hash for Test123456 to verify...');
      
      const newHash = await bcrypt.hash(testPassword, 12);
      console.log('New hash: ' + newHash);
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
})();
