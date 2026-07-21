import { prisma } from '../index';
import { AppError } from '../utils/AppError';

export class FeatureService {
  /**
   * Get all available features
   */
  async getAllFeatures() {
    return prisma.feature.findMany({
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get features for a specific organization
   */
  async getOrganizationFeatures(organizationId: string) {
    const orgFeatures = await prisma.organizationFeature.findMany({
      where: { organizationId },
      include: { feature: true },
    });

    return orgFeatures.map(of => ({
      ...of.feature,
      isEnabled: of.isEnabled,
      settings: of.settings,
    }));
  }

  /**
   * Update features for an organization
   * This implements the "Dual List View" logic: adding and removing features
   */
  async updateOrganizationFeatures(organizationId: string, featureKeys: string[]) {
    // 1. Find all features by keys
    const features = await prisma.feature.findMany({
      where: { key: { in: featureKeys } },
    });

    if (features.length !== featureKeys.length) {
      throw new AppError('Some feature keys are invalid', 400);
    }

    const featureIds = features.map(f => f.id);

    // 2. Use a transaction to update features
    return prisma.$transaction(async (tx) => {
      // Remove features not in the list
      await tx.organizationFeature.deleteMany({
        where: {
          organizationId,
          featureId: { notIn: featureIds },
        },
      });

      // Upsert features in the list
      for (const feature of features) {
        await tx.organizationFeature.upsert({
          where: {
            organizationId_featureId: {
              organizationId,
              featureId: feature.id,
            },
          },
          create: {
            organizationId,
            featureId: feature.id,
            isEnabled: true,
          },
          update: {
            isEnabled: true,
          },
        });
      }

      return this.getOrganizationFeatures(organizationId);
    });
  }

  /**
   * Log feature usage
   */
  async logUsage(data: {
    featureKey: string;
    organizationId: string;
    userId?: string;
    action?: string;
    metadata?: Record<string, any>;
  }) {
    const feature = await prisma.feature.findUnique({
      where: { key: data.featureKey },
    });

    if (!feature) {
      throw new AppError('Feature not found', 404);
    }

    return prisma.featureUsageLog.create({
      data: {
        featureId: feature.id,
        organizationId: data.organizationId,
        userId: data.userId,
        action: data.action,
        metadata: data.metadata,
      },
    });
  }

  /**
   * Check if a feature is enabled for an organization
   */
  async isFeatureEnabled(organizationId: string, featureKey: string): Promise<boolean> {
    const orgFeature = await prisma.organizationFeature.findFirst({
      where: {
        organizationId,
        feature: { key: featureKey },
      },
    });

    return !!orgFeature?.isEnabled;
  }
}
