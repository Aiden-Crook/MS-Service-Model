import { logger } from '../utils/logger';

export interface CacheOptions {
  ttl?: number;
  namespace?: string;
}

export interface CacheResult<T> {
  data: T;
  cachedAt: Date;
  ttl?: number;
}

export class CacheManager {
  private cache: Map<string, { data: any; expiresAt: number }> = new Map();
  private readonly defaultTTL: number = 3600000;
  private enabled: boolean = true;

  constructor(options?: { defaultTTL?: number; enabled?: boolean }) {
    if (options?.defaultTTL) {
      this.defaultTTL = options.defaultTTL;
    }
    if (options?.enabled !== undefined) {
      this.enabled = options.enabled;
    }
  }

  private generateKey(key: string, namespace?: string): string {
    return namespace ? `${namespace}:${key}` : key;
  }

  private isExpired(expiresAt: number): boolean {
    return Date.now() > expiresAt;
  }

  async get<T>(key: string, namespace?: string): Promise<T | null> {
    if (!this.enabled) {
      return null;
    }

    const fullKey = this.generateKey(key, namespace);
    const cached = this.cache.get(fullKey);

    if (!cached) {
      return null;
    }

    if (this.isExpired(cached.expiresAt)) {
      this.cache.delete(fullKey);
      return null;
    }

    logger.debug('Cache hit', { key: fullKey });
    return cached.data as T;
  }

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    const cached = await this.get<T>(key, options?.namespace);

    if (cached !== null) {
      return cached;
    }

    const data = await fetcher();
    await this.set(key, data, options);
    return data;
  }

  async set(key: string, data: any, options?: CacheOptions): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const fullKey = this.generateKey(key, options?.namespace);
    const ttl = options?.ttl || this.defaultTTL;
    const expiresAt = Date.now() + ttl;

    this.cache.set(fullKey, { data, expiresAt });

    logger.debug('Cache set', { key: fullKey, ttl });
  }

  async delete(key: string, namespace?: string): Promise<void> {
    const fullKey = this.generateKey(key, namespace);
    this.cache.delete(fullKey);

    logger.debug('Cache delete', { key: fullKey });
  }

  async deletePattern(pattern: string, namespace?: string): Promise<void> {
    const fullPattern = this.generateKey(pattern, namespace);
    const regex = new RegExp(fullPattern.replace(/\*/g, '.*'));

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }

    logger.debug('Cache delete pattern', { pattern: fullPattern });
  }

  async clear(namespace?: string): Promise<void> {
    if (namespace) {
      const prefix = `${namespace}:`;
      for (const key of this.cache.keys()) {
        if (key.startsWith(prefix)) {
          this.cache.delete(key);
        }
      }
    } else {
      this.cache.clear();
    }

    logger.debug('Cache clear', { namespace });
  }

  async exists(key: string, namespace?: string): Promise<boolean> {
    const fullKey = this.generateKey(key, namespace);
    const cached = this.cache.get(fullKey);

    if (!cached) {
      return false;
    }

    if (this.isExpired(cached.expiresAt)) {
      this.cache.delete(fullKey);
      return false;
    }

    return true;
  }

  async getMultiple<T>(keys: string[], namespace?: string): Promise<(T | null)[]> {
    return Promise.all(keys.map((key) => this.get<T>(key, namespace)));
  }

  async setMultiple(items: Array<{ key: string; data: any }>, options?: CacheOptions): Promise<void> {
    await Promise.all(items.map((item) => this.set(item.key, item.data, options)));
  }

  async deleteMultiple(keys: string[], namespace?: string): Promise<void> {
    await Promise.all(keys.map((key) => this.delete(key, namespace)));
  }

  async getOrSetMultiple<T>(
    items: Array<{ key: string; fetcher: () => Promise<T> }>,
    options?: CacheOptions
  ): Promise<T[]> {
    return Promise.all(items.map((item) => this.getOrSet(item.key, item.fetcher, options)));
  }

  async getTTL(key: string, namespace?: string): Promise<number | null> {
    const fullKey = this.generateKey(key, namespace);
    const cached = this.cache.get(fullKey);

    if (!cached) {
      return null;
    }

    const remainingTTL = cached.expiresAt - Date.now();
    return remainingTTL > 0 ? remainingTTL : null;
  }

  async extendTTL(key: string, ttl: number, namespace?: string): Promise<boolean> {
    const fullKey = this.generateKey(key, namespace);
    const cached = this.cache.get(fullKey);

    if (!cached) {
      return false;
    }

    cached.expiresAt = Date.now() + ttl;
    return true;
  }

  async getStats(namespace?: string): Promise<{
    size: number;
    hitRate: number;
    keys: string[];
  }> {
    let keys: string[] = [];

    if (namespace) {
      const prefix = `${namespace}:`;
      keys = Array.from(this.cache.keys()).filter((key) => key.startsWith(prefix));
    } else {
      keys = Array.from(this.cache.keys());
    }

    return {
      size: keys.length,
      hitRate: 0,
      keys,
    };
  }

  enable(): void {
    this.enabled = true;
    logger.info('Cache enabled');
  }

  disable(): void {
    this.enabled = false;
    logger.info('Cache disabled');
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}

export const cacheManager = new CacheManager({
  defaultTTL: parseInt(process.env.CACHE_DEFAULT_TTL || '3600000'),
  enabled: process.env.CACHE_ENABLED !== 'false',
});

export default CacheManager;
