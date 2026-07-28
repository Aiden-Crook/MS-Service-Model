import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { SystemService } from '../system.service';
import { prisma } from '../../lib/prisma';
import { connection, emailQueue, imageQueue, workflowQueue, dataExportQueue } from '../../lib/queue';
import { getMetrics, clearMetrics } from '../../middleware/metrics.middleware';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    organization: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    tenant: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    user: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    form: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    formSubmission: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    workflow: {
      findMany: jest.fn()
    },
    document: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    image: {
      findMany: jest.fn(),
      count: jest.fn()
    },
    $queryRaw: jest.fn()
  }
}));

// A function declaration, not a const arrow function: jest.mock() factories
// are hoisted above the rest of the file by ts-jest, so a const here would
// be accessed before initialization (TDZ) - function declarations hoist too,
// avoiding that.
function makeMockQueue() {
  return { getJobCounts: jest.fn() };
}

jest.mock('../../lib/queue', () => ({
  connection: {
    ping: jest.fn()
  },
  emailQueue: makeMockQueue(),
  imageQueue: makeMockQueue(),
  workflowQueue: makeMockQueue(),
  dataExportQueue: makeMockQueue()
}));

jest.mock('../../middleware/metrics.middleware', () => ({
  getMetrics: jest.fn(),
  clearMetrics: jest.fn()
}));

describe('SystemService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SUPERADMIN_EMAIL = 'superadmin@example.com';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // A previous "createSuperAdmin" describe block tested a SystemService method
  // that doesn't exist in the real class at all - superadmin provisioning
  // actually happens through AuthService.register()'s isFirstUser branch
  // (covered in auth.service.test.ts), not a separate SystemService method.
  // Removed rather than kept testing a phantom API.

  describe('getDetailedHealth', () => {
    it('should return healthy status when all checks pass', async () => {
      jest.mocked(prisma.$queryRaw).mockResolvedValue([{ status: 'up' }]);
      jest.mocked(connection.ping).mockResolvedValue('PONG');
      jest.mocked(emailQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(imageQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(workflowQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(dataExportQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(prisma.form.count).mockResolvedValue(100);

      const result = await SystemService.getDetailedHealth();

      expect(result.overallStatus).toBe('healthy');
      expect(result.checks.database.status).toBe('healthy');
      expect(result.checks.redis.status).toBe('healthy');
      expect(result.checks.queues.status).toBe('healthy');
      expect(result.checks.storage.status).toBe('healthy');
    });

    it('should return degraded status when database is slow', async () => {
      jest.mocked(prisma.$queryRaw).mockImplementation(
        (async () => new Promise((resolve) => setTimeout(() => resolve([{ status: 'up' }]), 100))) as any
      );
      jest.mocked(connection.ping).mockResolvedValue('PONG');
      jest.mocked(emailQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(imageQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(workflowQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(dataExportQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(prisma.form.count).mockResolvedValue(100);

      const result = await SystemService.getDetailedHealth();

      expect(result.overallStatus).toBe('degraded');
      expect(result.checks.database.status).toBe('degraded');
    });

    it('should return critical status when database is down', async () => {
      jest.mocked(prisma.$queryRaw).mockRejectedValue(new Error('Database connection failed'));
      jest.mocked(connection.ping).mockResolvedValue('PONG');
      jest.mocked(emailQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(imageQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(workflowQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(dataExportQueue.getJobCounts).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      jest.mocked(prisma.form.count).mockResolvedValue(100);

      const result = await SystemService.getDetailedHealth();

      expect(result.overallStatus).toBe('critical');
      expect(result.checks.database.status).toBe('critical');
      expect(result.checks.database.connected).toBe(false);
    });
  });

  describe('getDetailedMetrics', () => {
    it('should return detailed metrics', async () => {
      const mockMetrics = {
        requestCount: 1000,
        averageResponseTime: 50,
        slowRequests: 10,
        errorCount: 5,
        responseTimes: [40, 45, 50, 55, 60]
      };

      jest.mocked(prisma.organization.findMany).mockResolvedValue([]);
      jest.mocked(prisma.tenant.findMany).mockResolvedValue([]);
      jest.mocked(prisma.user.findMany).mockResolvedValue([]);
      jest.mocked(prisma.form.findMany).mockResolvedValue([]);
      jest.mocked(prisma.formSubmission.findMany).mockResolvedValue([]);
      jest.mocked(prisma.workflow.findMany).mockResolvedValue([]);
      jest.mocked(prisma.document.findMany).mockResolvedValue([]);
      jest.mocked(prisma.image.findMany).mockResolvedValue([]);
      jest.mocked(prisma.organization.count).mockResolvedValue(10);
      jest.mocked(prisma.tenant.count).mockResolvedValue(20);
      jest.mocked(prisma.user.count).mockResolvedValue(100);
      jest.mocked(prisma.form.count).mockResolvedValue(50);
      jest.mocked(prisma.formSubmission.count).mockResolvedValue(500);
      jest.mocked(prisma.document.count).mockResolvedValue(75);
      jest.mocked(prisma.image.count).mockResolvedValue(200);
      jest.mocked(emailQueue.getJobCounts).mockResolvedValue({ waiting: 5, active: 2, completed: 100 });
      jest.mocked(imageQueue.getJobCounts).mockResolvedValue({ waiting: 5, active: 2, completed: 100 });
      jest.mocked(workflowQueue.getJobCounts).mockResolvedValue({ waiting: 5, active: 2, completed: 100 });
      jest.mocked(dataExportQueue.getJobCounts).mockResolvedValue({ waiting: 5, active: 2, completed: 100 });
      jest.mocked(getMetrics).mockReturnValue(mockMetrics);

      const result = await SystemService.getDetailedMetrics();

      expect(result.entities.organizations.total).toBe(10);
      expect(result.entities.users.total).toBe(100);
      expect(result.http.requestCount).toBe(1000);
      expect(result.http.averageResponseTime).toBe(50);
      expect(result.http.errorCount).toBe(5);
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getPerformanceMetrics', () => {
    it('should return performance metrics', async () => {
      const mockMetrics = {
        requestCount: 1000,
        averageResponseTime: 50,
        slowRequests: 10,
        errorCount: 5,
        responseTimes: Array.from({ length: 100 }, (_, i) => 20 + i)
      };

      const perfStats = { waiting: 10, active: 5, completed: 100, failed: 2, delayed: 1 };
      jest.mocked(emailQueue.getJobCounts).mockResolvedValue(perfStats);
      jest.mocked(imageQueue.getJobCounts).mockResolvedValue(perfStats);
      jest.mocked(workflowQueue.getJobCounts).mockResolvedValue(perfStats);
      jest.mocked(dataExportQueue.getJobCounts).mockResolvedValue(perfStats);
      jest.mocked(getMetrics).mockReturnValue(mockMetrics);

      const result = await SystemService.getPerformanceMetrics();

      expect(result.http.avgResponseTime).toBeGreaterThan(0);
      expect(result.http.p95ResponseTime).toBeGreaterThan(0);
      expect(result.http.p99ResponseTime).toBeGreaterThan(0);
      expect(result.http.requestRate).toBeGreaterThan(0);
      expect(result.http.errorRate).toBeGreaterThan(0);
      expect(result.queues.emails).toBeDefined();
      expect(result.queues.imageProcessing).toBeDefined();
      expect(result.queues.workflowExecution).toBeDefined();
      expect(result.queues.dataExport).toBeDefined();
      expect(result.timestamp).toBeDefined();
    });
  });

  // These three are private static methods that read from the metrics
  // middleware's global getMetrics()/process.uptime(), not pure functions of
  // explicit arguments - call them via the (SystemService as any) bypass and
  // control their inputs through the already-mocked getMetrics().
  const callPrivate = (name: string, ...args: any[]) => (SystemService as any)[name](...args);

  const fixtureMetrics = (overrides: Partial<ReturnType<typeof getMetrics>>) => ({
    requestCount: 0,
    averageResponseTime: 0,
    slowRequests: 0,
    errorCount: 0,
    responseTimes: [] as number[],
    ...overrides
  });

  describe('calculatePercentile', () => {
    it('should calculate median (50th percentile)', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ responseTimes: [10, 20, 30, 40, 50] }));
      const result = await callPrivate('calculatePercentile', 0.5);
      expect(result).toBe(30);
    });

    it('should calculate 95th percentile', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ responseTimes: Array.from({ length: 100 }, (_, i) => i) }));
      const result = await callPrivate('calculatePercentile', 0.95);
      expect(result).toBe(95);
    });

    it('should handle empty array', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ responseTimes: [] }));
      const result = await callPrivate('calculatePercentile', 0.5);
      expect(result).toBe(0);
    });

    it('should handle single value', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ responseTimes: [42] }));
      const result = await callPrivate('calculatePercentile', 0.5);
      expect(result).toBe(42);
    });
  });

  describe('calculateRequestRate', () => {
    it('should calculate request count over process uptime', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ requestCount: 300 }));
      const uptimeSpy = jest.spyOn(process, 'uptime').mockReturnValue(100);
      const result = await callPrivate('calculateRequestRate');
      expect(result).toBe(3);
      uptimeSpy.mockRestore();
    });

    it('should return 0 when there have been no requests', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ requestCount: 0 }));
      const uptimeSpy = jest.spyOn(process, 'uptime').mockReturnValue(100);
      const result = await callPrivate('calculateRequestRate');
      expect(result).toBe(0);
      uptimeSpy.mockRestore();
    });
  });

  describe('calculateErrorRate', () => {
    it('should calculate error rate', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ requestCount: 100, errorCount: 5 }));
      const result = await callPrivate('calculateErrorRate');
      expect(result).toBe(0.05);
    });

    it('should return 0 when no errors', async () => {
      jest.mocked(getMetrics).mockReturnValue(fixtureMetrics({ requestCount: 100, errorCount: 0 }));
      const result = await callPrivate('calculateErrorRate');
      expect(result).toBe(0);
    });
  });
});
