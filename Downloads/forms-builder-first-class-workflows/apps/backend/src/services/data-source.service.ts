import { prisma } from '../lib/prisma';
import { IntegrationService } from './integration.service';
import { logger } from '../utils/logger';
import { applyDataProcessing } from '../utils/data-processing';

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
    return prisma.dataSource.create({
      data
    });
  }

  async update(id: string, data: {
    name?: string;
    description?: string;
    config?: any;
    entities?: any;
  }) {
    return prisma.dataSource.update({
      where: { id },
      data
    });
  }

  async delete(id: string) {
    return prisma.dataSource.delete({
      where: { id }
    });
  }

  async findById(id: string) {
    return prisma.dataSource.findUnique({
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
  }

  async findAll(tenantId: string) {
    return prisma.dataSource.findMany({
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
  }

  private static readonly PUBLIC_EXECUTE_ALLOWED_KEYS = [
    'filters',
    'distinct',
    'limit',
    'variables'
  ];

  async execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean) {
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
    const config = {
      ...dataSource.config as object,
      ...safeParams
    };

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
