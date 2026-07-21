import { prisma } from '../lib/prisma';
import { IntegrationEntity, CreateIntegrationRequest, UpdateIntegrationRequest } from '../types/integration.types';
import { encryptSensitiveFields, decryptSensitiveFields } from '../utils/config-encryption';

async function decryptEntity(entity: IntegrationEntity): Promise<IntegrationEntity> {
  return { ...entity, config: await decryptSensitiveFields(entity.config) };
}

export const integrationRepository = {
  async create(userId: string, data: CreateIntegrationRequest): Promise<IntegrationEntity> {
    const encryptedConfig = await encryptSensitiveFields(data.config);
    const created = await prisma.integration.create({
      data: {
        type: data.type,
        name: data.name,
        config: encryptedConfig,
        userId,
        tenantId: data.tenantId,
      },
    });
    return decryptEntity(created);
  },

  async findAll(userId: string): Promise<IntegrationEntity[]> {
    const rows = await prisma.integration.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map(decryptEntity));
  },

  async findByTenant(tenantId: string): Promise<IntegrationEntity[]> {
    const rows = await prisma.integration.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map(decryptEntity));
  },

  async findById(id: string): Promise<IntegrationEntity | null> {
    const row = await prisma.integration.findUnique({
      where: { id },
    });
    return row ? decryptEntity(row) : null;
  },

  async update(id: string, data: UpdateIntegrationRequest): Promise<IntegrationEntity> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.config) updateData.config = await encryptSensitiveFields(data.config);

    const updated = await prisma.integration.update({
      where: { id },
      data: updateData,
    });
    return decryptEntity(updated);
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
