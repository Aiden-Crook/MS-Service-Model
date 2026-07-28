import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import fs from 'fs/promises';
import { v1Router } from './routes/v1.routes';
import { errorHandler } from './middleware/error.middleware';
import { logger } from './utils/logger';
import { prisma } from './lib/prisma';
import { SchedulerService } from './services/scheduler.service';
import { SignalingService } from './services/signaling.service';
import { healthChecker } from './lib/health-check';
import { appConfig } from './config/app.config';
import { eventBus } from './lib/event-bus';
import { onEvent } from './lib/events';
import path from 'path';

import { tenantMiddleware } from './middleware/tenant.middleware';
import { metricsMiddleware, getMetricsMiddleware } from './middleware/metrics.middleware';
import { MiddlewareHelpers } from './utils/middleware-helpers';

import { protect, requirePermission } from './middleware/auth.middleware';
import { Permission } from './types/rbac.types';
import { validateEnv } from './config/env';
import { redisCache } from './lib/redis-cache';

import { contentRoutes } from './routes/content.routes';
import { imageRoutes } from './routes/image.routes';
import { authRoutes } from './routes/auth.routes';
import formRoutes from './routes/form.routes';
import folderRoutes from './routes/folder.routes';
import fragmentRoutes from './routes/fragment.routes';
import approvalRoutes from './routes/approval.routes';
import assignmentRoutes from './routes/assignment.routes';
import integrationRoutes from './routes/integration.routes';
import workflowRoutes from './routes/workflow.routes';
import organizationRoutes from './routes/organization.routes';
import userRoutes from './routes/user.routes';
import auditRoutes from './routes/audit.routes';
import aiRoutes from './routes/ai.routes';
import systemRoutes from './routes/system.routes';
import pluginRoutes from './routes/plugin.routes';
import dataSourceRoutes from './routes/data-source.routes';
import documentRoutes from './routes/document.routes';
import docGenRoutes from './routes/docgen.routes';
import featureRoutes from './routes/feature.routes';


// Validate environment variables early
validateEnv();

export { prisma };

const app = express();
const PORT = appConfig.get('port');

// Trust proxy (Cloudflare, Nginx, etc.)
app.set('trust proxy', 1);

// Middleware

// 1. Handle Private Network Access (PNA) and OPTIONS requests explicitly
// This MUST be before CORS to ensure headers are set correctly
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    if (req.headers['access-control-request-private-network']) {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
    // Also ensure headers are allowed for preflight
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-tenant-id, Accept, X-Requested-With, Access-Control-Request-Private-Network');
  }
  next();
});

// 2. CORS must be one of the first middlewares
app.use(cors({
  origin: (origin, callback) => {
    // If no origin (like mobile apps or curl requests), allow it
    if (!origin) return callback(null, true);

    const env = appConfig.get('env');
    const isDevelopment = env === 'development';

    const corsConfig = appConfig.get('cors');
    const allowedOrigins = [
      'https://quokkaforms.com',
      'https://www.quokkaforms.com',
      corsConfig?.frontendUrl,
      process.env.FRONTEND_URL,
      process.env.CORS_FRONTEND_URL,
      'https://forms.aidencrook.com',
      'https://api-forms.aidencrook.com'
    ].filter(Boolean) as string[];

    // Parse CORS_ALLOWED_ORIGINS if present
    if (process.env.CORS_ALLOWED_ORIGINS) {
      try {
        const parsed = JSON.parse(process.env.CORS_ALLOWED_ORIGINS);
        if (Array.isArray(parsed)) {
          allowedOrigins.push(...parsed);
        }
      } catch (e) {
        logger.warn('Failed to parse CORS_ALLOWED_ORIGINS', { error: e });
      }
    }

    // Add development origins
    allowedOrigins.push(
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001'
    );

    const normalizedOrigin = origin.trim();

    // Check for subdomains
    const isSubdomain = (origin: string) => {
      try {
        const url = new URL(origin);
        const hostname = url.hostname;
        // .endsWith('quokkaforms.com') alone also matches "evilquokkaforms.com" - a domain
        // an attacker can register outright, not a subdomain of it at all. Verified live:
        // this let an Origin of https://evilquokkaforms.com through with
        // Access-Control-Allow-Credentials: true. Requiring an exact match or a
        // dot-prefixed suffix closes that off.
        const isRealSubdomainOf = (domain: string) => hostname === domain || hostname.endsWith('.' + domain);
        return isRealSubdomainOf('quokkaforms.com') ||
          isRealSubdomainOf('aidencrook.com') ||
          (isDevelopment && hostname.includes('localhost'));
      } catch {
        return false;
      }
    };

    // Check for private IP ranges (only in development)
    const isPrivateIP = (origin: string) => {
      if (!isDevelopment) return false;
      return origin.startsWith('http://192.168.') ||
        origin.startsWith('http://10.') ||
        origin.startsWith('http://172.');
    };

    if (allowedOrigins.includes(normalizedOrigin) ||
      isSubdomain(normalizedOrigin) ||
      isPrivateIP(normalizedOrigin)) {
      callback(null, true);
    } else {
      // In development, also allow any origin if it's on localhost/loopback
      if (isDevelopment && (
        normalizedOrigin.includes('localhost') ||
        normalizedOrigin.includes('127.0.0.1') ||
        normalizedOrigin.includes('0.0.0.0')
      )) {
        return callback(null, true);
      }
      logger.warn('Blocked by CORS', { origin });
      // Return null, false instead of an Error to avoid crashing preflight
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id', 'Accept', 'X-Requested-With', 'Access-Control-Request-Private-Network'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 86400 // 24 hours cache for preflight
}));

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://*.aidencrook.com", "https://*.quokkaforms.com"],
      connectSrc: ["'self'", "https://*.aidencrook.com", "https://*.quokkaforms.com", "wss://*.aidencrook.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'self'"],
    },
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
}));
app.use(cookieParser());
app.use(compression());
app.use(metricsMiddleware);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use('/api/auth', MiddlewareHelpers.rateLimit({
  windowMs: 15 * 60 * 1000,
  max: appConfig.get('env') === 'development' ? 2000 : 1000, // Increased from 100 to 1000 for production
  skipSuccessfulRequests: false
}));

app.use('/api', MiddlewareHelpers.rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150000, // 10k RPM target (10,000 * 15 = 150,000 per window) - was left at 500,000 from a load test run, which disabled rate limiting on every public endpoint in practice
  skipSuccessfulRequests: false
}));

app.use('/health', MiddlewareHelpers.rateLimit({
  windowMs: 60 * 1000,
  max: 300, // Increased from 60 to 300
  skipSuccessfulRequests: false
}));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use(tenantMiddleware);

// API v1 Routes (versioned)
app.use('/api/v1', v1Router);

// Backward compatibility: mount v1 routes at /api as well
// TODO: Deprecate in future version - clients should migrate to /api/v1
app.use('/api', v1Router);

// Health check (both paths for compatibility)
app.get('/health', async (req, res) => {
  const health = await healthChecker.checkAll();
  const isHealthy = health.status === 'healthy';

  res.status(isHealthy ? 200 : 503).json(health);
});

// Swagger Documentation
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/api/health', async (req, res) => {
  const health = await healthChecker.checkAll();
  const isHealthy = health.status === 'healthy';

  res.status(isHealthy ? 200 : 503).json(health);
});



app.get('/metrics', protect, requirePermission(Permission.MANAGE_SYSTEM), getMetricsMiddleware);

// Error handling middleware (must be last)
app.use(errorHandler);

// Register health checks
healthChecker.register(
  'database',
  async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      return false;
    }
  },
  { critical: true }
);

healthChecker.register(
  'scheduler',
  async () => {
    return SchedulerService.isHealthy();
  }
);

healthChecker.register(
  'websocket',
  async () => {
    return SignalingService.getInstance().isHealthy();
  }
);

healthChecker.register(
  'job-queue',
  async () => {
    return redisCache.isReady();
  }
);

// Setup event handlers
onEvent('user.created', (data) => {
  logger.info('New user created', data);
});

onEvent('user.login', (data) => {
  logger.info('User logged in', data);
});

onEvent('document.created', (data) => {
  logger.info('New document created', data);
});

onEvent('form.submitted', (data) => {
  logger.info('Form submitted', data);
});

onEvent('system.error', (data) => {
  logger.error('System error', new Error(data.error), data.context);
});



// Ensure temp directories exist
const tempDir = path.join(process.cwd(), 'temp', 'uploads');
fs.mkdir(tempDir, { recursive: true }).catch(err => {
  logger.warn(`Failed to create temp directory: ${err.message}`);
});

// Start server
const server = app.listen(PORT, async () => {
  logger.info(`Server running on port ${PORT}`);

  // Initialize WebSocket Signaling Server
  SignalingService.getInstance().initialize(server);

  try {
    await redisCache.connect();
    await SchedulerService.init();
  } catch (error) {
    logger.error('Failed to initialize services:', error);
  }
});

// Graceful shutdown
const shutdown = async (signal: string) => {
  logger.info(`${signal} received. Starting graceful shutdown...`);

  // 1. Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed.');
  });

  try {
    // 2. Close database connections
    await prisma.$disconnect();
    logger.info('Database connections closed.');

    // 3. Close other services (Scheduler, etc.)
    // await SchedulerService.stop(); // If there's a stop method
    await redisCache.disconnect();

    logger.info('Graceful shutdown completed.');
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }

  // Force shutdown after 30s if not finished
  setTimeout(() => {
    logger.error('Shutdown timed out, forcing exit.');
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
