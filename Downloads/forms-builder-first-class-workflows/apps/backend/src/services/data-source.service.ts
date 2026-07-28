import { prisma } from '../lib/prisma';
import { IntegrationService } from './integration.service';
import { logger } from '../utils/logger';
import { applyDataProcessing } from '../utils/data-processing';
import { encryptSensitiveFields, decryptSensitiveFields } from '../utils/config-encryption';
import { AppError } from '../utils/AppError';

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

  // tenantId is only enforced when supplied — the public execute() path has no authenticated
  // tenant context at all (that path is authorized via the published form schema instead), so
  // callers on that path must omit it rather than pass an arbitrary/absent value.
  async update(id: string, data: {
    name?: string;
    description?: string;
    config?: any;
    entities?: any;
  }, tenantId?: string) {
    const existing = await this.findById(id, tenantId);
    if (!existing) {
      throw new AppError('Data source not found', 404);
    }

    const updateData = data.config
      ? { ...data, config: await encryptSensitiveFields(data.config) }
      : data;
    const updated = await prisma.dataSource.update({
      where: { id },
      data: updateData
    });
    return { ...updated, config: await decryptSensitiveFields(updated.config as object) };
  }

  async delete(id: string, tenantId?: string) {
    const existing = await this.findById(id, tenantId);
    if (!existing) {
      throw new AppError('Data source not found', 404);
    }

    return prisma.dataSource.delete({
      where: { id }
    });
  }

  async findById(id: string, tenantId?: string) {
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
    // A data source with no tenantId is shared/global; one with a tenantId is only visible to
    // the matching tenant. tenantId is only checked when the caller supplied one — the public
    // execute() path intentionally omits it, relying on the form-schema-reference check instead.
    if (tenantId !== undefined && found.tenantId && found.tenantId !== tenantId) {
      return null;
    }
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

  async execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean, authoritativeQueryTemplate?: string, tenantId?: string, authoritativeObjectName?: string) {
    logger.info(`Executing data source ${id} for user ${userId}`);
    // Only enforce tenant scoping for authenticated callers — the public path has no tenant
    // context of its own and is authorized separately, via the published form schema reference.
    const dataSource = await this.findById(id, isAuthenticated ? tenantId : undefined);
    if (!dataSource) {
      logger.error(`Data source ${id} not found`);
      throw new AppError('Data source not found', 404);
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

    // Table-mode bindings (database table select, Supabase table, etc.) need objectName/tableName
    // to know which table to read; that key is stripped from an unauthenticated caller's params
    // above, so restore it from the server-resolved, published-form-schema value instead of
    // leaving the binding permanently broken for public/live forms.
    if (authoritativeObjectName) {
      config.objectName = authoritativeObjectName;
      config.tableName = authoritativeObjectName;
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

  // discoverSchema is only ever called by an authenticated admin/builder request (the controller
  // rejects unauthenticated calls before reaching here), so tenantId is always enforced when an
  // existing id is supplied.
  async discoverSchema(id: string | undefined, userId: string, config?: any, integrationId?: string, tenantId?: string) {
    if (id && id !== 'new') {
      const dataSource = await this.findById(id, tenantId);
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
