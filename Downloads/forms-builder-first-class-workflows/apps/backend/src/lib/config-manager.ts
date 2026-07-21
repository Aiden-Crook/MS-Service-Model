import { z } from 'zod';
import { logger } from '../utils/logger';

export interface ConfigSchema<T> {
  [key: string]: z.ZodType<T>;
}

export interface ConfigOptions<T> {
  schema: z.ZodType<T>;
  envPrefix?: string;
  defaults?: Partial<T>;
  required?: boolean;
}

export interface ConfigChangeEvent<T> {
  key: string;
  oldValue: T[keyof T];
  newValue: T[keyof T];
  timestamp: Date;
}

export class ConfigManager<T extends Record<string, any>> {
  private config: T;
  private schema: z.ZodType<T>;
  private defaults: Partial<T>;
  private listeners: Map<string, Set<(value: any) => void>> = new Map();

  constructor(options: ConfigOptions<T>) {
    this.schema = options.schema;
    this.defaults = options.defaults || {};
    this.config = this.loadConfig();
  }

  private loadConfig(): T {
    try {
      const envConfig = this.loadFromEnv();

      const mergedConfig = {
        ...this.defaults,
        ...envConfig,
      };

      const validated = this.schema.parse(mergedConfig);

      logger.info('Configuration loaded successfully', {
        keys: Object.keys(validated),
      });

      return validated;
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.error('Configuration validation failed', error, {
          errors: error.errors,
        });

        if (process.env.NODE_ENV === 'production') {
          throw new Error('Invalid configuration. See logs for details.');
        }
      }

      throw error;
    }
  }

  private loadFromEnv(): Partial<T> {
    const envConfig: Partial<T> = {};

    const objectSchema = this.schema as any as z.ZodObject<any>;
    
    for (const key in objectSchema.shape) {
      const envKey = key.toUpperCase().replace(/([A-Z])/g, '_$1');
      const envValue = process.env[envKey];

      if (envValue !== undefined) {
        const fieldSchema = objectSchema.shape[key] as z.ZodTypeAny;

        try {
          let parsedValue: any = envValue;

          if (fieldSchema instanceof z.ZodNumber) {
            parsedValue = parseFloat(envValue);
          } else if (fieldSchema instanceof z.ZodBoolean) {
            parsedValue = envValue.toLowerCase() === 'true' || envValue === '1';
          } else if (fieldSchema instanceof z.ZodObject) {
            parsedValue = JSON.parse(envValue);
          }

          (envConfig as any)[key] = parsedValue;
        } catch (error) {
          logger.warn(`Failed to parse env variable ${envKey}`, error as Error);
        }
      }
    }

    return envConfig;
  }

  get<K extends keyof T>(key: K): T[K] {
    return this.config[key];
  }

  getAll(): Readonly<T> {
    return { ...this.config };
  }

  set<K extends keyof T>(key: K, value: T[K]): void {
    const oldValue = this.config[key];
    this.config[key] = value;

    this.notifyListeners(key, value, oldValue);

    logger.info('Configuration updated', { key, oldValue, newValue: value });
  }

  update(updates: Partial<T>): void {
    for (const key in updates) {
      this.set(key as keyof T, updates[key as keyof T]!);
    }
  }

  reset(): void {
    this.config = this.loadConfig();
    logger.info('Configuration reset to defaults');
  }

  on<K extends keyof T>(key: K, listener: (value: T[K]) => void): () => void {
    const keyStr = String(key);
    if (!this.listeners.has(keyStr)) {
      this.listeners.set(keyStr, new Set());
    }

    this.listeners.get(keyStr)!.add(listener);

    return () => {
      const keyListeners = this.listeners.get(keyStr);
      if (keyListeners) {
        keyListeners.delete(listener);
      }
    };
  }

  off<K extends keyof T>(key: K, listener: (value: T[K]) => void): void {
    const keyStr = String(key);
    const keyListeners = this.listeners.get(keyStr);
    if (keyListeners) {
      keyListeners.delete(listener);
    }
  }

  validate(config: Partial<T>): { valid: boolean; errors?: z.ZodError } {
    try {
      this.schema.parse({ ...this.config, ...config });
      return { valid: true };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { valid: false, errors: error };
      }
      throw error;
    }
  }

  export(): string {
    return JSON.stringify(this.config, null, 2);
  }

  import(configString: string): void {
    try {
      const importedConfig = JSON.parse(configString);
      const validated = this.schema.parse(importedConfig);
      this.config = validated;
      logger.info('Configuration imported successfully');
    } catch (error) {
      logger.error('Failed to import configuration', error);
      throw new Error('Invalid configuration format');
    }
  }

  private notifyListeners<K extends keyof T>(key: K, newValue: T[K], oldValue: T[K]): void {
    const keyStr = String(key);
    const keyListeners = this.listeners.get(keyStr);
    if (keyListeners) {
      keyListeners.forEach((listener) => {
        try {
          listener(newValue);
        } catch (error) {
          logger.error('Configuration listener error', error as Error, { key: keyStr });
        }
      });
    }
  }
}

export function createConfig<T extends Record<string, any>>(
  schema: z.ZodType<T>,
  defaults?: Partial<T>
): ConfigManager<T> {
  return new ConfigManager({
    schema,
    defaults,
  });
}

export const commonSchemas = {
  port: z.coerce.number().int().min(1).max(65535),
  host: z.string().min(1),
  url: z.string().url(),
  email: z.string().email(),
  positiveNumber: z.coerce.number().positive(),
  nonNegativeNumber: z.coerce.number().nonnegative(),
  boolean: z.coerce.boolean(),
  string: z.string(),
  array: z.array(z.any()),
  object: z.object({}).passthrough(),
};

export const createServerConfig = (defaults?: {
  port?: number;
  host?: string;
  env?: 'development' | 'production' | 'test';
}) => {
  return createConfig(
    z.object({
      port: commonSchemas.port.default(3000),
      host: commonSchemas.host.default('0.0.0.0'),
      env: z.enum(['development', 'production', 'test']).default('development'),
      cors: z.object({
        enabled: z.boolean().default(true),
        origins: z.array(z.string()).default(['*']),
      }),
    }),
    defaults as any
  );
};

export const createDatabaseConfig = (defaults?: {
  url?: string;
  poolSize?: number;
}) => {
  return createConfig(
    z.object({
      url: z.string().url(),
      poolSize: commonSchemas.positiveNumber.default(10),
      ssl: z.boolean().default(false),
      timeout: commonSchemas.positiveNumber.default(30000),
    }),
    defaults as any
  );
};

export const createRedisConfig = (defaults?: {
  host?: string;
  port?: number;
  password?: string;
}) => {
  return createConfig(
    z.object({
      host: commonSchemas.host.default('localhost'),
      port: commonSchemas.port.default(6379),
      password: z.string().optional(),
      db: commonSchemas.nonNegativeNumber.default(0),
      keyPrefix: z.string().default('app:'),
    }),
    defaults as any
  );
};

export default ConfigManager;
