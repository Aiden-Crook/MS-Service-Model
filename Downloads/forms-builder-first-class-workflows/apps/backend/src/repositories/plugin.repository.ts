import { prisma } from '../lib/prisma';
import { Prisma } from '@prisma/client';

export class PluginRepository {
  async findAll(params?: {
    type?: string;
    isEnabled?: boolean;
    tenantId?: string;
  }) {
    const { type, isEnabled, tenantId } = params || {};
    
    // If tenantId is provided, we might want to check installations
    // But for now let's just return all plugins, and frontend can check enabled status
    // Or we can filter.
    
    return prisma.plugin.findMany({
      where: {
        ...(type && { type }),
      },
      include: {
        installations: tenantId ? {
          where: { tenantId }
        } : false
      }
    });
  }

  async findById(id: string) {
    return prisma.plugin.findUnique({
      where: { id },
      include: {
        installations: true
      }
    });
  }
  
  async findByKey(key: string) {
    return prisma.plugin.findUnique({
      where: { key }
    });
  }

  async create(data: Prisma.PluginCreateInput) {
    return prisma.plugin.create({
      data
    });
  }

  async update(id: string, data: Prisma.PluginUpdateInput) {
    return prisma.plugin.update({
      where: { id },
      data
    });
  }

  async delete(id: string) {
    return prisma.plugin.delete({
      where: { id }
    });
  }
  
  // Installation methods
  
  async getInstallation(pluginId: string, tenantId: string) {
    return prisma.pluginInstallation.findUnique({
      where: {
        pluginId_tenantId: {
          pluginId,
          tenantId
        }
      }
    });
  }
  
  async upsertInstallation(pluginId: string, tenantId: string, data: { isEnabled?: boolean, settings?: any }) {
    return prisma.pluginInstallation.upsert({
      where: {
        pluginId_tenantId: {
          pluginId,
          tenantId
        }
      },
      update: {
        ...(data.isEnabled !== undefined && { isEnabled: data.isEnabled }),
        ...(data.settings !== undefined && { settings: data.settings })
      },
      create: {
        pluginId,
        tenantId,
        isEnabled: data.isEnabled ?? true,
        settings: data.settings ?? {}
      }
    });
  }
}

export const pluginRepository = new PluginRepository();
