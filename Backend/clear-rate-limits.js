import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379')
});

(async () => {
  try {
    console.log('🔧 Clearing rate limit counters...\n');
    
    // Get all rate limit keys
    const keys = await redisClient.keys('rl:*');
    
    if (keys.length === 0) {
      console.log('ℹ️  No rate limit keys found in Redis');
    } else {
      console.log(`Found ${keys.length} rate limit key(s):\n`);
      
      for (const key of keys) {
        await redisClient.del(key);
        console.log(`✓ Cleared: ${key}`);
      }
      
      console.log(`\n✓ ${keys.length} rate limit counter(s) cleared!\n`);
    }
    
    console.log('📝 Note: Rate limiting is now disabled in development mode.');
    console.log('   You can log in without limits in development.\n');
    
    redisClient.quit();
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
