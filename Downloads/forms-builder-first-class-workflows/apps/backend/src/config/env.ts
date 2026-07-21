import { z } from 'zod';
import dotenv from 'dotenv';
import { logger } from '../utils/logger';

dotenv.config();

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(3001),
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32),
    REDIS_URL: z.string().url().optional(),
    SENTRY_DSN: z.string().url().optional(),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    LOG_LEVEL: z.enum(['DEBUG', 'INFO', 'WARN', 'ERROR']).default('INFO'),
});

export const validateEnv = () => {
    try {
        const parsed = envSchema.parse(process.env);
        logger.info('Environment variables validated successfully');
        return parsed;
    } catch (error) {
        if (error instanceof z.ZodError) {
            const missingVars = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join('\n');
            logger.error('❌ Invalid environment variables:\n' + missingVars);
        }
        process.exit(1);
    }
};

export const env = validateEnv();
