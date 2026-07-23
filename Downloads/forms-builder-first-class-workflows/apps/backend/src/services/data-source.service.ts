import { prisma } from '../lib/prisma';
import { IntegrationService } from './integration.service';
import { logger } from '../utils/logger';
import { applyDataProcessing } from '../utils/data-processing';
import { encryptSensitiveFields, decryptSensitiveFields } from '../utils/config-encryption';

export class DataSourceService {
  private integrationService: IntegrationService;

  constructor() {
    this.integrationService = new IntegrationService();
  }

  async create(data: {
    name: string;
    description?: string;
    integrationId?: string;
    config: any;
    entities?: any;
    tenantId: string;
  }) {
    const created = await prisma.dataSource.create({
      data: { ...data, config: await encryptSensitiveFields(data.config) }
    });
    return { ...created, config: await decryptSensitiveFields(created.config as object) };
  }

  async update(id: string, data: {
    name?: string;
    description?: string;
    config?: any;
    entities?: any;
  }) {
    const updateData = data.config
      ? { ...data, config: await encryptSensitiveFields(data.config) }
      : data;
    const updated = await prisma.dataSource.update({
      where: { id },
      data: updateData
    });
    return { ...updated, config: await decryptSensitiveFields(updated.config as object) };
  }

  async delete(id: string) {
    return prisma.dataSource.delete({
      where: { id }
    });
  }

  async findById(id: string) {
    const found = await prisma.dataSource.findUnique({
      where: { id },
      include: {
        integration: {
          select: {
            id: true,
            name: true,
            type: true
          }
        }
      }
    });
    if (!found) return null;
    return { ...found, config: await decryptSensitiveFields(found.config as object) };
  }

  async findAll(tenantId: string) {
    const rows = await prisma.dataSource.findMany({
      where: { tenantId },
      include: {
        integration: {
          select: {
            id: true,
            name: true,
            type: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    return Promise.all(rows.map(async row => ({ ...row, config: await decryptSensitiveFields(row.config as object) })));
  }

  private static readonly PUBLIC_EXECUTE_ALLOWED_KEYS = [
    'filters',
    'distinct',
    'limit',
    'variables'
  ];

  async execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean, authoritativeQueryTemplate?: string) {
    logger.info(`Executing data source ${id} for user ${userId}`);
    const dataSource = await this.findById(id);
    if (!dataSource) {
      logger.error(`Data source ${id} not found`);
      throw new Error('Data source not found');
    }

    const safeParams = isAuthenticated
      ? params
      : Object.fromEntries(
          Object.entries(params || {}).filter(([key]) =>
            DataSourceService.PUBLIC_EXECUTE_ALLOWED_KEYS.includes(key)
          )
        );

    // Merge stored config with runtime params (if any)
    // Runtime params might handle pagination, filtering, etc.
    const config: any = {
      ...dataSource.config as object,
      ...safeParams
    };

    if (authoritativeQueryTemplate && (dataSource.config as any)?.type === 'database') {
      config.query = authoritativeQueryTemplate;
    }

    logger.info(`Data source config:`, { config, integrationId: dataSource.integrationId });

    // Delegate to IntegrationService to handle the actual execution
    // We pass the integration ID and the merged config
    let data = await this.integrationService.fetchData(
      dataSource.integrationId,
      userId,
      safeParams,
      config
    );

    // Apply Filters, Distinct, Limit
    data = applyDataProcessing(data, config);

    return data;
  }

  async discoverSchema(id: string | undefined, userId: string, config?: any, integrationId?: string) {
    if (id && id !== 'new') {
      const dataSource = await this.findById(id);
      if (dataSource) {
        // Use existing config if not provided
        config = config || dataSource.config;
        integrationId = integrationId || dataSource.integrationId || undefined;
      }
    }
    
    // Delegate to IntegrationService
    return this.integrationService.discoverSchema(integrationId || null, userId, config);
  }
}
