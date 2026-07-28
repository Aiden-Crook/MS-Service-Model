import { prisma } from '../lib/prisma';
import { workflowQueue, emailQueue, imageQueue, dataExportQueue, connection } from '../lib/queue';
import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError';
import { CloudflareService } from './cloudflare.service';
import { logger } from '../utils/logger';
import { getMetrics, clearMetrics } from '../middleware/metrics.middleware';

// Maps the queue names historically used with the old in-memory job-queue stub
// to the real BullMQ Queue instances, so callers keyed off those names keep working.
const QUEUES_BY_NAME: Record<string, typeof workflowQueue> = {
  'emails': emailQueue,
  'image-processing': imageQueue,
  'workflow-execution': workflowQueue,
  'data-export': dataExportQueue,
};

export class SystemService {
  // Was previously backed by an in-memory JobQueue stub that nothing ever added jobs to
  // (real job dispatch has always gone through the BullMQ queues in lib/queue.ts), so every
  // queue stat/health check silently reported empty/healthy regardless of the real queues'
  // actual backlog or failure counts. This reads the real BullMQ state instead.
  private static async getRealQueueStats(queueName: string) {
    const queue = QUEUES_BY_NAME[queueName];
    if (!queue) return undefined;

    const counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
    return {
      waiting: counts.waiting || 0,
      active: counts.active || 0,
      completed: counts.completed || 0,
      failed: counts.failed || 0,
      delayed: counts.delayed || 0,
    };
  }

  static async isInitialized() {
    try {
      const userCount = await prisma.user.count();
      return userCount > 0;
    } catch (error) {
      // If table doesn't exist or DB connection fails, assume not initialized
      return false;
    }
  }

  static async migrate() {
    // 1. Run Schema Migrations
    await new Promise((resolve, reject) => {
      const { exec } = require('child_process');
      exec('npx prisma migrate deploy', (error: any, stdout: any, stderr: any) => {
        if (error) {
          logger.error('Migration failed:', error);
          reject(error);
          return;
        }
        if (stdout) logger.info('Migration output:', stdout);
        if (stderr) logger.warn('Migration stderr:', stderr);
        resolve(true);
      });
    });

    // 2. Seed Default Features
    try {
      const features = [
        {
          key: 'ai-form-builder',
          name: 'AI Form Builder',
          description: 'Generate forms using AI',
          category: 'AI',
        },
        {
          key: 'workflow-integrations',
          name: 'Workflow Integrations',
          description: 'Connect forms to third-party services',
          category: 'Integration',
        },
        {
          key: 'approvals',
          name: 'Approval Workflows',
          description: 'Multi-stage approval process for submissions',
          category: 'Automation',
        },
        {
          name: 'Advanced Analytics',
          key: 'advanced-analytics',
          description: 'Detailed insights and charts for form submissions.',
          category: 'Analytics',
        },
        {
          name: 'White Labeling',
          key: 'white-labeling',
          description: 'Remove Quokka branding and use custom domains.',
          category: 'Enterprise',
        },
        {
          name: 'SSO Integration',
          key: 'sso-integration',
          description: 'Single Sign-On using OIDC, SAML, or Google.',
          category: 'Security',
        },
        {
          name: 'API Access',
          key: 'api-access',
          description: 'Full access to the REST API for custom integrations.',
          category: 'Developer',
        },
        {
          name: 'Document Generation',
          key: 'document-generation',
          description: 'Automatically generate PDF and Word documents from form submissions.',
          category: 'Automation',
        },
        {
          name: 'Audit Logs',
          key: 'audit-logging',
          description: 'Comprehensive tracking of every change made within the organization.',
          category: 'Security',
        },
        {
          name: 'Webhooks',
          key: 'webhooks',
          description: 'Trigger external systems with outgoing webhooks on form events.',
          category: 'Developer',
        },
        {
          name: 'Custom Domains',
          key: 'custom-domains',
          description: 'Host your forms on your own custom domain (e.g., forms.yourcompany.com).',
          category: 'Enterprise',
        },
        {
          name: 'Signatures',
          key: 'signature-fields',
          description: 'Legally binding e-signatures directly within your forms.',
          category: 'Legal',
        },
        {
          name: 'Payments',
          key: 'payment-integration',
          description: 'Collect payments via Stripe or PayPal during form submission.',
          category: 'Commerce',
        },
        {
          name: 'Data Retention',
          key: 'data-retention',
          description: 'Custom rules for how long submission data is stored before auto-deletion.',
          category: 'Security',
        },
        {
          name: 'Offline Mode',
          key: 'offline-mode',
          description: 'Fill out forms without internet and sync automatically when back online.',
          category: 'Mobile',
        },
        {
          name: 'Multi-language',
          key: 'multi-language',
          description: 'Create forms in multiple languages with automatic translation options.',
          category: 'Localization',
        },
        {
          name: 'Custom Theming',
          key: 'custom-theming',
          description: 'Deep UI customization with custom CSS and advanced brand kits.',
          category: 'Design',
        },
        {
          name: 'Encryption',
          key: 'data-encryption',
          description: 'Secure sensitive data with client-side encryption before storage.',
          category: 'Security',
        }
      ];

      logger.info('Seeding default features...');
      for (const feature of features) {
        await prisma.feature.upsert({
          where: { key: feature.key },
          update: feature,
          create: feature,
        });
      }
      logger.info('Features seeded successfully');
    } catch (error) {
      logger.error('Failed to seed features:', error);
      // We don't reject here because migration itself succeeded, 
      // and feature seeding shouldn't block the whole process if it fails partially.
    }
  }

  static async setup(data: any) {
    // 0. Ensure Database is Connected
    const dbHealth = await this.checkDatabase();
    if (!dbHealth.connected) {
      throw new AppError(`Database connection failed: ${dbHealth.error || 'Unknown error'}`, 503);
    }

    // 1. Ensure Database is Initialized (Run Migrations)
    try {
      await this.migrate();
    } catch (e) {
      logger.error('Failed to run migrations during setup:', e);
      // Proceeding might fail if tables don't exist
    }

    // Double check initialization status to prevent race conditions or misuse
    const isInit = await this.isInitialized();
    if (isInit) {
      throw new AppError('System is already initialized', 403);
    }

    const {
      organizationName,
      organizationSlug,
      tenantName,
      tenantSlug,
      userEmail,
      userPassword,
      userName
    } = data;

    // Transaction to ensure atomicity
    return await prisma.$transaction(async (tx) => {
      // Check if domain is already taken
      const domain = userEmail.split('@')[1];
      const domainExists = await tx.organization.findUnique({
        where: { domain }
      });

      // 1. Create Organization
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug: organizationSlug,
          domain: domainExists ? null : domain, // Only set domain if it's available
        }
      });

      // 2. Create Tenant
      const tenant = await tx.tenant.create({
        data: {
          name: tenantName,
          slug: tenantSlug,
          organizationId: organization.id
        }
      });

      // 3. Create User (Superadmin)
      const hashedPassword = await bcrypt.hash(userPassword, 12);
      const user = await tx.user.create({
        data: {
          email: userEmail,
          password: hashedPassword,
          name: userName,
          role: 'superadmin',
          organizationId: organization.id,
          isActive: true
        }
      });

      // 4. Add User to Tenant as Admin
      await tx.tenantMember.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          role: 'admin'
        }
      });

      // 5. Setup Cloudflare DNS for the initial tenant
      // We do this outside the transaction or just fire and forget
      CloudflareService.createCnameRecord(tenantSlug, 'quokkaforms.com').catch(err => logger.error('Failed to create CNAME record:', err));

      return {
        organization,
        tenant,
        user: {
          id: user.id,
          email: user.email,
          role: user.role
        }
      };
    });
  }

  static async getQueueMetrics() {
    const [counts, workers] = await Promise.all([
      workflowQueue.getJobCounts(
        'active',
        'completed',
        'failed',
        'delayed',
        'waiting',
        'paused'
      ),
      workflowQueue.getWorkers(),
    ]);

    return {
      counts,
      workerCount: workers.length,
      queueName: workflowQueue.name,
      isPaused: await workflowQueue.isPaused(),
    };
  }

  static async getStats() {
    const [
      organizationCount,
      tenantCount,
      userCount,
      formCount,
      submissionCount
      // workflowCount, // Workflow model does not exist in schema
      // dbSize // This is tricky to get accurately across DBs, so we might skip or approximate
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.tenant.count(),
      prisma.user.count(),
      prisma.form.count(),
      prisma.formSubmission.count(),
      // prisma.workflow.count()
    ]);

    return {
      organizationCount,
      tenantCount,
      userCount,
      formCount,
      submissionCount,
      workflowCount: 0, // Default to 0
      systemHealth: 'healthy', // Mock for now, could check DB connection
      timestamp: new Date().toISOString()
    };
  }

  static async getDetailedMetrics() {
    const [
      organizations,
      tenants,
      users,
      forms,
      submissions,
      workflows,
      documents,
      images
    ] = await Promise.all([
      prisma.organization.findMany({ take: 10 }),
      prisma.tenant.findMany({ take: 10 }),
      prisma.user.findMany({ take: 10 }),
      prisma.form.findMany({ take: 10 }),
      prisma.formSubmission.findMany({ take: 10 }),
      prisma.workflow.findMany({ take: 10 }).catch(() => []),
      prisma.document.findMany({ take: 10 }),
      prisma.image.findMany({ take: 10 })
    ]);

    const emailQueueStats = await this.getRealQueueStats('emails');
    const imageQueueStats = await this.getRealQueueStats('image-processing');
    const workflowQueueStats = await this.getRealQueueStats('workflow-execution');
    const exportQueueStats = await this.getRealQueueStats('data-export');

    const metrics = getMetrics();

    return {
      entities: {
        organizations: {
          total: await prisma.organization.count(),
          recent: organizations.slice(0, 5)
        },
        tenants: {
          total: await prisma.tenant.count(),
          recent: tenants.slice(0, 5)
        },
        users: {
          total: await prisma.user.count(),
          recent: users.slice(0, 5)
        },
        forms: {
          total: await prisma.form.count(),
          recent: forms.slice(0, 5)
        },
        submissions: {
          total: await prisma.formSubmission.count(),
          recent: submissions.slice(0, 5)
        },
        workflows: {
          total: workflows.length,
          recent: workflows.slice(0, 5)
        },
        documents: {
          total: await prisma.document.count(),
          recent: documents.slice(0, 5)
        },
        images: {
          total: await prisma.image.count(),
          recent: images.slice(0, 5)
        }
      },
      queues: {
        emails: emailQueueStats,
        imageProcessing: imageQueueStats,
        workflowExecution: workflowQueueStats,
        dataExport: exportQueueStats
      },
      http: {
        requestCount: metrics.requestCount,
        averageResponseTime: metrics.averageResponseTime,
        slowRequests: metrics.slowRequests,
        errorCount: metrics.errorCount
      },
      timestamp: new Date().toISOString()
    };
  }

  static async getDetailedHealth() {
    const checks = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
      queues: await this.checkQueues(),
      storage: await this.checkStorage()
    };

    const overallStatus = Object.values(checks).every(check => check.status === 'healthy')
      ? 'healthy'
      : Object.values(checks).some(check => check.status === 'critical')
        ? 'critical'
        : 'degraded';

    return {
      overallStatus,
      checks,
      timestamp: new Date().toISOString()
    };
  }

  static async getPerformanceMetrics() {
    const [
      avgResponseTime,
      p95ResponseTime,
      p99ResponseTime,
      requestRate,
      errorRate
    ] = await Promise.all([
      this.calculatePercentile(0.5),
      this.calculatePercentile(0.95),
      this.calculatePercentile(0.99),
      this.calculateRequestRate(),
      this.calculateErrorRate()
    ]);

    const queuePerformance = await Promise.all([
      this.getQueuePerformance('emails'),
      this.getQueuePerformance('image-processing'),
      this.getQueuePerformance('workflow-execution'),
      this.getQueuePerformance('data-export')
    ]);

    return {
      http: {
        avgResponseTime,
        p95ResponseTime,
        p99ResponseTime,
        requestRate,
        errorRate
      },
      queues: {
        emails: queuePerformance[0],
        imageProcessing: queuePerformance[1],
        workflowExecution: queuePerformance[2],
        dataExport: queuePerformance[3]
      },
      timestamp: new Date().toISOString()
    };
  }

  public static async checkDatabase() {
    try {
      const start = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const latency = Date.now() - start;

      return {
        status: latency < 100 ? 'healthy' : 'degraded',
        latency,
        connected: true
      };
    } catch (error) {
      logger.error('Database health check failed', error);
      return {
        status: 'critical',
        latency: null,
        connected: false,
        error: (error as Error).message
      };
    }
  }

  private static async checkRedis() {
    try {
      const start = Date.now();
      await connection.ping();
      const latency = Date.now() - start;

      return {
        status: latency < 50 ? 'healthy' : 'degraded',
        latency,
        connected: true
      };
    } catch (error) {
      logger.error('Redis health check failed', error);
      return {
        status: 'critical',
        latency: null,
        connected: false,
        error: (error as Error).message
      };
    }
  }

  private static async checkQueues() {
    try {
      const stats = await Promise.all([
        this.getRealQueueStats('emails'),
        this.getRealQueueStats('image-processing'),
        this.getRealQueueStats('workflow-execution'),
        this.getRealQueueStats('data-export')
      ]);

      const totalWaiting = stats.reduce((sum, s) => sum + (s?.waiting || 0), 0);
      const totalFailed = stats.reduce((sum, s) => sum + (s?.failed || 0), 0);

      return {
        status: totalFailed === 0 ? 'healthy' : totalFailed < 10 ? 'degraded' : 'critical',
        waiting: totalWaiting,
        failed: totalFailed,
        processing: stats.reduce((sum, s) => sum + (s?.active || 0), 0)
      };
    } catch (error) {
      logger.error('Queue health check failed', error);
      return {
        status: 'critical',
        waiting: 0,
        failed: 0,
        processing: 0,
        error: (error as Error).message
      };
    }
  }

  private static async checkStorage() {
    try {
      const storageDir = process.env.STORAGE_PATH || './uploads';
      const fs = await import('fs/promises');
      await fs.access(storageDir);

      return {
        status: 'healthy',
        path: storageDir,
        accessible: true
      };
    } catch (error) {
      logger.error('Storage health check failed', error);
      return {
        status: 'critical',
        path: process.env.STORAGE_PATH || './uploads',
        accessible: false,
        error: (error as Error).message
      };
    }
  }

  private static async calculatePercentile(percentile: number): Promise<number> {
    const metrics = getMetrics();
    const sortedResponseTimes = [...metrics.responseTimes].sort((a, b) => a - b);
    const index = Math.floor(sortedResponseTimes.length * percentile);
    return sortedResponseTimes[index] || 0;
  }

  private static async calculateRequestRate(): Promise<number> {
    const metrics = getMetrics();
    const uptime = process.uptime();
    return metrics.requestCount / uptime;
  }

  private static async calculateErrorRate(): Promise<number> {
    const metrics = getMetrics();
    return metrics.errorCount / metrics.requestCount;
  }

  private static async getQueuePerformance(queueName: string) {
    const stats = await this.getRealQueueStats(queueName);
    if (!stats) return null;

    return {
      waiting: stats.waiting,
      active: stats.active,
      completed: stats.completed,
      failed: stats.failed,
      delayed: stats.delayed
    };
  }
}
