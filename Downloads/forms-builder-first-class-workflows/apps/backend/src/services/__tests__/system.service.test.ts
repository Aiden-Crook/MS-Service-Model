import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { SystemService } from '../system.service';
import { prisma } from '../../lib/prisma';
import { jobQueue } from '../../lib/job-queue';
import { connection } from '../../lib/queue';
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

jest.mock('../../lib/job-queue', () => ({
  jobQueue: {
    getStats: jest.fn()
  }
}));

jest.mock('../../lib/queue', () => ({
  connection: {
    ping: jest.fn()
  }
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

  describe('createSuperAdmin', () => {
    it('should create a superadmin user', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'superadmin@example.com',
        firstName: 'Super',
        lastName: 'Admin',
        role: 'superadmin',
        createdAt: new Date()
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue(mockUser);

      const result = await SystemService.createSuperAdmin({
        email: 'superadmin@example.com',
        password: 'SuperAdmin123!',
        firstName: 'Super',
        lastName: 'Admin'
      });

      expect(result.email).toBe('superadmin@example.com');
      expect(result.role).toBe('superadmin');
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it('should throw error if user already exists', async () => {
      const existingUser = {
        id: 'existing-user',
        email: 'superadmin@example.com',
        role: 'user'
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(existingUser);

      await expect(
        SystemService.createSuperAdmin({
          email: 'superadmin@example.com',
          password: 'SuperAdmin123!',
          firstName: 'Super',
          lastName: 'Admin'
        })
      ).rejects.toThrow('User already exists');
    });

    it('should throw error if superadmin already exists', async () => {
      const existingSuperadmin = {
        id: 'existing-superadmin',
        email: 'admin@example.com',
        role: 'superadmin'
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(existingSuperadmin);

      await expect(
        SystemService.createSuperAdmin({
          email: 'new-superadmin@example.com',
          password: 'SuperAdmin123!',
          firstName: 'Super',
          lastName: 'Admin'
        })
      ).rejects.toThrow('Superadmin already exists');
    });
  });

  describe('getDetailedHealth', () => {
    it('should return healthy status when all checks pass', async () => {
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([{ status: 'up' }]);
      (connection.ping as jest.Mock).mockResolvedValue('PONG');
      (jobQueue.getStats as jest.Mock).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      (prisma.form.count as jest.Mock).mockResolvedValue(100);

      const result = await SystemService.getDetailedHealth();

      expect(result.overallStatus).toBe('healthy');
      expect(result.checks.database.status).toBe('healthy');
      expect(result.checks.redis.status).toBe('healthy');
      expect(result.checks.queues.status).toBe('healthy');
      expect(result.checks.storage.status).toBe('healthy');
    });

    it('should return degraded status when database is slow', async () => {
      (prisma.$queryRaw as jest.Mock).mockImplementation(
        async () => new Promise((resolve) => setTimeout(() => resolve([{ status: 'up' }]), 100))
      );
      (connection.ping as jest.Mock).mockResolvedValue('PONG');
      (jobQueue.getStats as jest.Mock).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      (prisma.form.count as jest.Mock).mockResolvedValue(100);

      const result = await SystemService.getDetailedHealth();

      expect(result.overallStatus).toBe('degraded');
      expect(result.checks.database.status).toBe('degraded');
    });

    it('should return critical status when database is down', async () => {
      (prisma.$queryRaw as jest.Mock).mockRejectedValue(new Error('Database connection failed'));
      (connection.ping as jest.Mock).mockResolvedValue('PONG');
      (jobQueue.getStats as jest.Mock).mockResolvedValue({ waiting: 0, failed: 0, active: 0 });
      (prisma.form.count as jest.Mock).mockResolvedValue(100);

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

      (prisma.organization.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.tenant.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.user.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.form.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.formSubmission.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.workflow.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.document.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.image.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.organization.count as jest.Mock).mockResolvedValue(10);
      (prisma.tenant.count as jest.Mock).mockResolvedValue(20);
      (prisma.user.count as jest.Mock).mockResolvedValue(100);
      (prisma.form.count as jest.Mock).mockResolvedValue(50);
      (prisma.formSubmission.count as jest.Mock).mockResolvedValue(500);
      (prisma.document.count as jest.Mock).mockResolvedValue(75);
      (prisma.image.count as jest.Mock).mockResolvedValue(200);
      (jobQueue.getStats as jest.Mock).mockResolvedValue({ waiting: 5, active: 2, completed: 100 });
      (getMetrics as jest.Mock).mockReturnValue(mockMetrics);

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

      (jobQueue.getStats as jest.Mock).mockResolvedValue({
        waiting: 10,
        active: 5,
        completed: 100,
        failed: 2,
        delayed: 1
      });
      (getMetrics as jest.Mock).mockReturnValue(mockMetrics);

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

  describe('calculatePercentile', () => {
    it('should calculate median (50th percentile)', () => {
      const values = [10, 20, 30, 40, 50];
      const result = SystemService.calculatePercentile(values, 50);
      expect(result).toBe(30);
    });

    it('should calculate 95th percentile', () => {
      const values = Array.from({ length: 100 }, (_, i) => i);
      const result = SystemService.calculatePercentile(values, 95);
      expect(result).toBe(95);
    });

    it('should handle empty array', () => {
      const result = SystemService.calculatePercentile([], 50);
      expect(result).toBe(0);
    });

    it('should handle single value', () => {
      const result = SystemService.calculatePercentile([42], 50);
      expect(result).toBe(42);
    });
  });

  describe('calculateRequestRate', () => {
    it('should calculate request rate per second', () => {
      const now = Date.now();
      const responseTimes = [
        { timestamp: new Date(now - 1000), duration: 50 },
        { timestamp: new Date(now - 500), duration: 60 },
        { timestamp: new Date(now), duration: 40 }
      ];
      const result = SystemService.calculateRequestRate(responseTimes);
      expect(result).toBe(3);
    });

    it('should return 0 for empty array', () => {
      const result = SystemService.calculateRequestRate([]);
      expect(result).toBe(0);
    });
  });

  describe('calculateErrorRate', () => {
    it('should calculate error rate', () => {
      const responseTimes = Array.from({ length: 95 }, () => 50);
      const errorCount = 5;
      const result = SystemService.calculateErrorRate(responseTimes, errorCount);
      expect(result).toBe(0.05);
    });

    it('should return 0 when no errors', () => {
      const responseTimes = Array.from({ length: 100 }, () => 50);
      const errorCount = 0;
      const result = SystemService.calculateErrorRate(responseTimes, errorCount);
      expect(result).toBe(0);
    });

    it('should return 0 for empty array', () => {
      const result = SystemService.calculateErrorRate([], 5);
      expect(result).toBe(0);
    });
  });
});
