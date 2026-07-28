import { redisCache } from '../lib/redis-cache';
import { logger } from '../utils/logger';

const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_SECONDS = 15 * 60;
const NAMESPACE = 'login-attempts';

export interface LockoutStatus {
  locked: boolean;
  retryAfterSeconds?: number;
}

// Account-based (not IP-based) brute-force protection: after MAX_ATTEMPTS failed
// logins for a given email within LOCKOUT_WINDOW_SECONDS, further attempts are
// rejected until the window expires. Redis-backed so it survives across backend
// instances/restarts within the app's lifetime; fails OPEN (never blocks a real
// login) if Redis is unavailable, since availability of the app matters more
// than this specific defense-in-depth layer.
export class LoginLockoutService {
  async isLockedOut(email: string): Promise<LockoutStatus> {
    if (!redisCache.isReady()) return { locked: false };

    try {
      const count = await redisCache.get<number>(email, NAMESPACE);
      if (count !== null && count >= MAX_ATTEMPTS) {
        const ttl = await redisCache.getTTL(email, NAMESPACE);
        return { locked: true, retryAfterSeconds: ttl && ttl > 0 ? ttl : LOCKOUT_WINDOW_SECONDS };
      }
      return { locked: false };
    } catch (error) {
      logger.error('LoginLockoutService.isLockedOut failed, failing open', error as Error);
      return { locked: false };
    }
  }

  async recordFailedAttempt(email: string): Promise<void> {
    if (!redisCache.isReady()) return;

    try {
      const newCount = await redisCache.increment(email, 1, NAMESPACE);
      if (newCount === 1) {
        // First failed attempt in this window - start the clock.
        await redisCache.extendTTL(email, LOCKOUT_WINDOW_SECONDS, NAMESPACE);
      }
      if (newCount >= MAX_ATTEMPTS) {
        logger.warn('Account locked out after repeated failed login attempts', { email, attempts: newCount });
      }
    } catch (error) {
      logger.error('LoginLockoutService.recordFailedAttempt failed', error as Error);
    }
  }

  async resetAttempts(email: string): Promise<void> {
    if (!redisCache.isReady()) return;
    try {
      await redisCache.delete(email, NAMESPACE);
    } catch (error) {
      logger.error('LoginLockoutService.resetAttempts failed', error as Error);
    }
  }
}

export const loginLockoutService = new LoginLockoutService();
