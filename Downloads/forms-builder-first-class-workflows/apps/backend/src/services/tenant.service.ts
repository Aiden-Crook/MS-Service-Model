import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

export interface TenantSettings {
  maxStorageBytes?: number;
  uploadRateLimit?: {
    max: number;
    windowMs: number;
  };
}

export class TenantService {
  async getTenantSettings(tenantId: string): Promise<TenantSettings> {
    try {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { features: true }
      });

      if (!tenant || !tenant.features) {
        return {};
      }

      const features = tenant.features as any;
      return {
        maxStorageBytes: features.maxStorageBytes,
        uploadRateLimit: features.uploadRateLimit
      };
    } catch (error) {
      logger.error('Failed to get tenant settings', { tenantId, error });
      return {};
    }
  }

  async updateTenantStorageLimit(tenantId: string, limitBytes: number): Promise<void> {
    try {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { features: true }
      });

      const currentFeatures = (tenant?.features as any) || {};
      
      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          features: {
            ...currentFeatures,
            maxStorageBytes: limitBytes
          }
        }
      });
    } catch (error) {
      logger.error('Failed to update tenant storage limit', { tenantId, error });
      throw error;
    }
  }
}
