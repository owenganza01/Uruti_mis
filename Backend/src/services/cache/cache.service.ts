import { redis } from '../../config/redis.js';

class CacheService {
  /**
   * Get value from cache
   * @param key Cache key
   * @returns Parsed object or null
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await redis.get(key);
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch (error) {
      console.error(`Cache GET error [${key}]:`, error);
      return null; // Fail safe: return null so app fetches from DB
    }
  }

  /**
   * Set value in cache
   * @param key Cache key
   * @param value Data to store
   * @param ttlSeconds Time to live in seconds (default: 1 hour)
   */
  async set(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
    try {
      const data = JSON.stringify(value);
      await redis.set(key, data, 'EX', ttlSeconds);
    } catch (error) {
      console.error(`Cache SET error [${key}]:`, error);
    }
  }

  /**
   * Delete value from cache
   */
  async del(key: string): Promise<void> {
    try {
      await redis.del(key);
    } catch (error) {
      console.error(`Cache DEL error [${key}]:`, error);
    }
  }

  /**
   * Delete all keys matching a pattern (e.g. 'users:*')
   * WARNING: Expensive operation (uses SCAN), use sparingly
   */
  async clearPattern(pattern: string): Promise<void> {
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await redis.del(...keys);
        }
      } while (cursor !== '0');
    } catch (error) {
      console.error(`Cache CLEAR PATTERN error [${pattern}]:`, error);
    }
  }

  /**
   * Close connection
   */
  async disconnect(): Promise<void> {
    await redis.quit();
  }
}

export const cacheService = new CacheService();
