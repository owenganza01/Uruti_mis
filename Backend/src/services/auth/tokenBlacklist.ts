import { redis, redisAvailable } from '../../config/redis.js';

const BLACKLIST_PREFIX = 'bl:token:';

/**
 * Adds a token to the blacklist.
 * @param token The JWT access token (JTI or full string)
 * @param expiresInSeconds Time until the token naturally expires
 */
export const blacklistToken = async (token: string, expiresInSeconds: number): Promise<void> => {
  if (!redisAvailable) return; // Fail safe if redis is down

  
  // We use the full token signature as the key
  // In a more optimized version, we would extract the JTI (JWT ID) if available
  const key = `${BLACKLIST_PREFIX}${token}`;
  
  // Set in Redis with expiry matching the JWT expiry
  // After it expires naturally, we don't need to keep it in blacklist
  await redis.set(key, '1', 'EX', expiresInSeconds);
};

/**
 * Checks if a token is blacklisted.
 * @param token The JWT access token
 */
export const isTokenBlacklisted = async (token: string): Promise<boolean> => {
  if (!redisAvailable) return false;
  
  const key = `${BLACKLIST_PREFIX}${token}`;
  const result = await redis.get(key);
  
  return result === '1';
};
