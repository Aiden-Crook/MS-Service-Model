import { redisCache } from '../lib/redis-cache';
import { logger } from '../utils/logger';

const NAMESPACE = 'session-valid-after';
// Matches the JWT lifetime (auth.service.ts jwtExpiresIn default '7d') - no point
// remembering a cutoff longer than the longest-lived token it could ever affect.
const KEY_TTL_SECONDS = 7 * 24 * 60 * 60;

// A single "valid-after" timestamp per user, not a growing list of individual
// revoked tokens: simpler, self-cleaning (one key per user, TTL'd), and correct
// for how this app actually works today - one token per login, no multi-session
// management UI. Logging out (or changing your password) invalidates every JWT
// issued to that user before that moment, including on other devices - a
// stricter but honest tradeoff given there's no per-session tracking to revoke
// just one. Fails OPEN if Redis is unavailable (never blocks a legitimate
// request over this specific defense-in-depth layer).
export class SessionRevocationService {
  async invalidateAllSessions(userId: string): Promise<void> {
    if (!redisCache.isReady()) return;
    try {
      const nowSeconds = Math.floor(Date.now() / 1000);
      await redisCache.set(userId, nowSeconds, { ttl: KEY_TTL_SECONDS, namespace: NAMESPACE });
    } catch (error) {
      logger.error('SessionRevocationService.invalidateAllSessions failed', error as Error);
    }
  }

  async isTokenRevoked(userId: string, issuedAtSeconds: number | undefined): Promise<boolean> {
    if (!redisCache.isReady() || !issuedAtSeconds) return false;
    try {
      const validAfter = await redisCache.get<number>(userId, NAMESPACE);
      return validAfter !== null && issuedAtSeconds < validAfter;
    } catch (error) {
      logger.error('SessionRevocationService.isTokenRevoked failed, failing open', error as Error);
      return false;
    }
  }
}

export const sessionRevocationService = new SessionRevocationService();
