import { logger } from '../utils/logger';
import { CacheOptions, CacheResult } from './cache';

export interface RedisCacheOptions {
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  defaultTTL?: number;
}

export class RedisCache {
  private client: any = null;
  private isConnected: boolean = false;
  private keyPrefix: string;
  private defaultTTL: number;

  constructor(options?: RedisCacheOptions) {
    this.keyPrefix = options?.keyPrefix || 'app:';
    this.defaultTTL = options?.defaultTTL || 3600;
  }

  private generateKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    try {
      const Redis = (await import('ioredis')).default;
      if (process.env.REDIS_URL) {
        this.client = new Redis(process.env.REDIS_URL);
      } else {
        this.client = new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD,
          db: parseInt(process.env.REDIS_DB || '0'),
        });
      }

      this.client.on('error', (err: Error) => {
        logger.error('Redis client error', err);
        this.isConnected = false;
      });

      this.client.on('connect', () => {
        logger.info('Redis client connected');
        this.isConnected = true;
      });

      this.client.on('close', () => {
        logger.warn('Redis client disconnected');
        this.isConnected = false;
      });
    } catch (error) {
      logger.error('Failed to connect to Redis', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      logger.info('Redis client disconnected');
    }
  }

  async get<T>(key: string, namespace?: string): Promise<T | null> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, returning null for get');
      return null;
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      const data = await this.client.get(fullKey);

      if (!data) {
        logger.debug('Cache miss', { key: fullKey });
        return null;
      }

      logger.debug('Cache hit', { key: fullKey });
      return JSON.parse(data) as T;
    } catch (error) {
      logger.error('Redis get error', error, { key });
      return null;
    }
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
    if (!this.isConnected) {
      logger.warn('Redis not connected, skipping set');
      return;
    }

    try {
      const fullKey = this.generateKey(options?.namespace ? `${options.namespace}:${key}` : key);
      const ttl = options?.ttl || this.defaultTTL;

      await this.client.set(fullKey, JSON.stringify(data), 'EX', ttl);

      logger.debug('Cache set', { key: fullKey, ttl });
    } catch (error) {
      logger.error('Redis set error', error, { key });
    }
  }

  async delete(key: string, namespace?: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      await this.client.del(fullKey);

      logger.debug('Cache delete', { key: fullKey });
    } catch (error) {
      logger.error('Redis delete error', error, { key });
    }
  }

  async deletePattern(pattern: string, namespace?: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const fullPattern = this.generateKey(namespace ? `${namespace}:${pattern}` : pattern);
      const keys = await this.client.keys(fullPattern);

      if (keys.length > 0) {
        await this.client.del(keys);
      }

      logger.debug('Cache delete pattern', { pattern: fullPattern, count: keys.length });
    } catch (error) {
      logger.error('Redis delete pattern error', error, { pattern });
    }
  }

  async clear(namespace?: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const pattern = this.generateKey(namespace ? `${namespace}:*` : '*');
      const keys = await this.client.keys(pattern);

      if (keys.length > 0) {
        await this.client.del(keys);
      }

      logger.debug('Cache clear', { namespace, count: keys.length });
    } catch (error) {
      logger.error('Redis clear error', error, { namespace });
    }
  }

  async exists(key: string, namespace?: string): Promise<boolean> {
    if (!this.isConnected) {
      return false;
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      const result = await this.client.exists(fullKey);
      return result === 1;
    } catch (error) {
      logger.error('Redis exists error', error, { key });
      return false;
    }
  }

  async getMultiple<T>(keys: string[], namespace?: string): Promise<(T | null)[]> {
    if (!this.isConnected) {
      return keys.map(() => null);
    }

    try {
      const fullKeys = keys.map((key) => this.generateKey(namespace ? `${namespace}:${key}` : key));
      const values = await this.client.mget(fullKeys);

      return values.map((value: string | null) => (value ? JSON.parse(value) : null));
    } catch (error) {
      logger.error('Redis get multiple error', error);
      return keys.map(() => null);
    }
  }

  async setMultiple(items: Array<{ key: string; data: any }>, options?: CacheOptions): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const multi = this.client.multi();

      for (const item of items) {
        const fullKey = this.generateKey(options?.namespace ? `${options.namespace}:${item.key}` : item.key);
        const ttl = options?.ttl || this.defaultTTL;
        multi.set(fullKey, JSON.stringify(item.data), 'EX', ttl);
      }

      await multi.exec();

      logger.debug('Cache set multiple', { count: items.length });
    } catch (error) {
      logger.error('Redis set multiple error', error);
    }
  }

  async deleteMultiple(keys: string[], namespace?: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const fullKeys = keys.map((key) => this.generateKey(namespace ? `${namespace}:${key}` : key));
      await this.client.del(fullKeys);

      logger.debug('Cache delete multiple', { count: keys.length });
    } catch (error) {
      logger.error('Redis delete multiple error', error);
    }
  }

  async getOrSetMultiple<T>(
    items: Array<{ key: string; fetcher: () => Promise<T> }>,
    options?: CacheOptions
  ): Promise<T[]> {
    return Promise.all(items.map((item) => this.getOrSet(item.key, item.fetcher, options)));
  }

  async getTTL(key: string, namespace?: string): Promise<number | null> {
    if (!this.isConnected) {
      return null;
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      const ttl = await this.client.ttl(fullKey);
      return ttl >= 0 ? ttl : null;
    } catch (error) {
      logger.error('Redis get TTL error', error, { key });
      return null;
    }
  }

  async extendTTL(key: string, ttl: number, namespace?: string): Promise<boolean> {
    if (!this.isConnected) {
      return false;
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      const result = await this.client.expire(fullKey, ttl);
      return result === 1;
    } catch (error) {
      logger.error('Redis extend TTL error', error, { key });
      return false;
    }
  }

  async increment(key: string, by: number = 1, namespace?: string): Promise<number> {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      return await this.client.incrby(fullKey, by);
    } catch (error) {
      logger.error('Redis increment error', error, { key });
      throw error;
    }
  }

  async decrement(key: string, by: number = 1, namespace?: string): Promise<number> {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }

    try {
      const fullKey = this.generateKey(namespace ? `${namespace}:${key}` : key);
      return await this.client.decrby(fullKey, by);
    } catch (error) {
      logger.error('Redis decrement error', error, { key });
      throw error;
    }
  }

  async getStats(): Promise<{
    size: number;
    memoryUsage: number;
    hitRate: number;
  }> {
    if (!this.isConnected) {
      return {
        size: 0,
        memoryUsage: 0,
        hitRate: 0,
      };
    }

    try {
      const info = await this.client.info('stats');
      const keyspace = await this.client.info('keyspace');

      const keyspaceMatch = keyspace.match(/keys=(\d+)/);
      const size = keyspaceMatch ? parseInt(keyspaceMatch[1], 10) : 0;

      const infoMatch = info.match(/keyspace_hits:(\d+)/);
      const hits = infoMatch ? parseInt(infoMatch[1], 10) : 0;

      const missesMatch = info.match(/keyspace_misses:(\d+)/);
      const misses = missesMatch ? parseInt(missesMatch[1], 10) : 0;

      const hitRate = hits + misses > 0 ? hits / (hits + misses) : 0;

      const memoryMatch = info.match(/used_memory:(\d+)/);
      const memoryUsage = memoryMatch ? parseInt(memoryMatch[1], 10) : 0;

      return {
        size,
        memoryUsage,
        hitRate,
      };
    } catch (error) {
      logger.error('Redis get stats error', error);
      return {
        size: 0,
        memoryUsage: 0,
        hitRate: 0,
      };
    }
  }

  isReady(): boolean {
    return this.isConnected;
  }
}

export const redisCache = new RedisCache({
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'app:',
  defaultTTL: parseInt(process.env.REDIS_DEFAULT_TTL || '3600'),
});

export default RedisCache;
