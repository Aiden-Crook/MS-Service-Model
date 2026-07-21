import { prisma } from '../lib/prisma';
import { IntegrationEntity, CreateIntegrationRequest, UpdateIntegrationRequest } from '../types/integration.types';

export const integrationRepository = {
  async create(userId: string, data: CreateIntegrationRequest): Promise<IntegrationEntity> {
    return prisma.integration.create({
      data: {
        type: data.type,
        name: data.name,
        config: data.config,
        userId,
        tenantId: data.tenantId,
      },
    });
  },

  async findAll(userId: string): Promise<IntegrationEntity[]> {
    return prisma.integration.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findByTenant(tenantId: string): Promise<IntegrationEntity[]> {
    return prisma.integration.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findById(id: string): Promise<IntegrationEntity | null> {
    return prisma.integration.findUnique({
      where: { id },
    });
  },

  async update(id: string, data: UpdateIntegrationRequest): Promise<IntegrationEntity> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.config) updateData.config = data.config;

    return prisma.integration.update({
      where: { id },
      data: updateData,
    });
  },

  async delete(id: string): Promise<boolean> {
    try {
      await prisma.integration.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      return false;
    }
  }
};
