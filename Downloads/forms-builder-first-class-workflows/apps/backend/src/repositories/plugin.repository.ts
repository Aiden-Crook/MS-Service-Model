import { prisma } from '../lib/prisma';
import { Prisma } from '@prisma/client';

export class PluginRepository {
  async findAll(params?: {
    type?: string;
    tenantId?: string;
    scope: 'store' | 'mine';
    organizationId: string | null;
  }) {
    const { type, tenantId, scope, organizationId } = params || ({} as any);

    // 'store': official (organizationId null) plugins plus any tenant-owned plugin its
    // org has opted to share (isPublic). 'mine': only the caller's own org's plugins,
    // regardless of isPublic - matches the OR-clause pattern used for Fragment.isPublic.
    const scopeWhere =
      scope === 'store'
        ? { OR: [{ organizationId: null }, { isPublic: true }] }
        : { organizationId };

    return prisma.plugin.findMany({
      where: {
        ...(type && { type }),
        ...scopeWhere,
      },
      include: {
        installations: tenantId ? {
          where: { tenantId }
        } : false
      }
    });
  }

  async findById(id: string, viewer?: { organizationId: string | null; isSuperadmin: boolean }) {
    const plugin = await prisma.plugin.findUnique({
      where: { id },
      include: {
        installations: true
      }
    });

    if (!plugin || !viewer || viewer.isSuperadmin) return plugin;

    const isVisible = plugin.organizationId === null || plugin.isPublic || plugin.organizationId === viewer.organizationId;
    return isVisible ? plugin : null;
  }
  
  async findByKey(key: string) {
    return prisma.plugin.findUnique({
      where: { key }
    });
  }

  // Used to render form-field plugins on public, unauthenticated form-fill pages - only
  // the fields the browser actually needs to load/run the plugin, never code/manifest,
  // since a private org's plugin source shouldn't be exposed to arbitrary public visitors.
  async findEnabledForTenantPublic(tenantId: string) {
    const installations = await prisma.pluginInstallation.findMany({
      where: { tenantId, isEnabled: true },
      include: {
        plugin: {
          select: { id: true, key: true, name: true, type: true, scriptUrl: true, configSchema: true }
        }
      }
    });
    return installations
      .filter((i) => i.plugin.type === 'form-field')
      .map((i) => i.plugin);
  }

  // Every plugin currently enabled for this tenant, regardless of who owns it (official,
  // this org's own, or shared by another org) - for the authenticated "installed plugins"
  // admin view, where an uninstall action just needs the full plugin record to display.
  async findInstalledForTenant(tenantId: string) {
    const installations = await prisma.pluginInstallation.findMany({
      where: { tenantId, isEnabled: true },
      include: { plugin: true }
    });
    return installations.map((i) => i.plugin);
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
