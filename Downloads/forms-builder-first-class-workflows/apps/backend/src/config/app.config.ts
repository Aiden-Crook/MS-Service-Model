import { z } from 'zod';
import { createConfig, ConfigManager } from '../lib/config-manager';

const AppEnvEnum = z.enum(['development', 'staging', 'production']);

const AppConfigSchema = z.object({
  env: AppEnvEnum.default('development'),
  port: z.coerce.number().default(Number(process.env.PORT) || 3001),
  
  database: z.object({
    url: z.string().default('postgresql://localhost:5432/quokkaforms'),
  }).optional(),
  
  redis: z.object({
    host: z.string().default('localhost'),
    port: z.coerce.number().default(6379),
    password: z.string().optional(),
    database: z.coerce.number().default(0),
    keyPrefix: z.string().default('app:'),
    defaultTTL: z.coerce.number().default(3600),
  }).optional(),
  
  cache: z.object({
    enabled: z.boolean().default(true),
    defaultTTL: z.coerce.number().default(3600000),
  }).optional(),
  
  cors: z.object({
    frontendUrl: z.string().optional(),
    allowedOrigins: z.array(z.string()).default([]),
  }).optional(),
  
  storage: z.object({
    driver: z.enum(['local', 's3']).default('local'),
  }).optional(),
  
  email: z.object({
    from: z.string().default('noreply@example.com'),
    fromName: z.string().default('System'),
    host: z.string().default('smtp.ethereal.email'),
    port: z.coerce.number().default(587),
    secure: z.boolean().default(false),
    user: z.string().optional(),
    pass: z.string().optional(),
  }).optional(),
  
  logging: z.object({
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  }).optional(),
  
  eventBus: z.object({
    maxListeners: z.coerce.number().default(100),
    enableMetrics: z.boolean().default(false),
  }).optional(),
  
  jobQueue: z.object({
    concurrency: z.coerce.number().default(5),
  }).optional(),
});

type AppConfig = z.output<typeof AppConfigSchema>;

const loadAppConfig = (): ConfigManager<AppConfig> => {
  return createConfig(AppConfigSchema) as ConfigManager<AppConfig>;
};

export const appConfig = loadAppConfig();
export type { AppConfig };
