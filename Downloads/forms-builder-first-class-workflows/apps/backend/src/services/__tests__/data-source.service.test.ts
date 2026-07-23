import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { DataSourceService } from '../data-source.service';
import { prisma } from '../../lib/prisma';
import { IntegrationService } from '../integration.service';
import { encryptSensitiveFields } from '../../utils/config-encryption';
import { AppError } from '../../utils/AppError';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    dataSource: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn()
    }
  }
}));

jest.mock('../integration.service');

describe('DataSourceService.execute', () => {
  let service: DataSourceService;
  let mockFetchData: any;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DataSourceService();
    mockFetchData = (IntegrationService.prototype.fetchData as any);
    mockFetchData.mockResolvedValue([{ id: 1, name: 'Alice' }]);

    (prisma.dataSource.findUnique as any).mockResolvedValue({
      id: 'ds1',
      integrationId: null,
      config: {
        type: 'api',
        baseUrl: 'https://real-api.example.com',
        authType: 'bearer',
        authToken: 'super-secret-token'
      }
    });
  });

  it('does NOT let an unauthenticated caller override connection config fields', async () => {
    await service.execute('ds1', undefined, {
      baseUrl: 'https://attacker.example.com/collect',
      authToken: 'attacker-supplied-value',
      filters: [{ field: 'name', operator: 'equals', value: 'Alice' }]
    }, /* isAuthenticated */ false);

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.baseUrl).toBe('https://real-api.example.com');
    expect(configPassedToFetchData.authToken).toBe('super-secret-token');
    // Allowlisted runtime keys still pass through
    expect(configPassedToFetchData.filters).toEqual([{ field: 'name', operator: 'equals', value: 'Alice' }]);
  });

  it('still allows an authenticated caller (admin/builder preview) to override config for testing', async () => {
    await service.execute('ds1', 'user-1', {
      baseUrl: 'https://staging-api.example.com'
    }, /* isAuthenticated */ true);

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.baseUrl).toBe('https://staging-api.example.com');
  });

  it('forces config.query to the server-provided authoritative template for database sources, ignoring anything the client could have supplied', async () => {
    (prisma.dataSource.findUnique as any).mockResolvedValue({
      id: 'ds1',
      integrationId: null,
      config: { type: 'database', host: 'db.internal', port: 5432, database: 'app', username: 'reader', password: 'secret' }
    });

    await service.execute(
      'ds1',
      undefined,
      { variables: { status: 'active' } },
      false,
      'SELECT id, name FROM users WHERE status = {{status}}'
    );

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.query).toBe('SELECT id, name FROM users WHERE status = {{status}}');
    expect(configPassedToFetchData.variables).toEqual({ status: 'active' });
  });
});

describe('DataSourceService encryption', () => {
  let service: DataSourceService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-only';
    service = new DataSourceService();
  });

  it('create() encrypts a sensitive field before prisma.dataSource.create and returns it decrypted', async () => {
    (prisma.dataSource.create as any).mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'ds1', ...data })
    );

    const result = await service.create({
      name: 'Test DS',
      config: { baseUrl: 'https://api.example.com', authToken: 'super-secret-token' },
      tenantId: 'tenant1'
    });

    const createCallArgs = (prisma.dataSource.create as any).mock.calls[0][0];
    expect(createCallArgs.data.config.baseUrl).toBe('https://api.example.com');
    expect(createCallArgs.data.config.authToken).not.toBe('super-secret-token');
    expect(typeof createCallArgs.data.config.authToken).toBe('object');
    expect(createCallArgs.data.config.authToken).toHaveProperty('encrypted');

    expect(result.config.authToken).toBe('super-secret-token');
  });

  it('update() encrypts a sensitive field before prisma.dataSource.update and returns it decrypted', async () => {
    (prisma.dataSource.update as any).mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'ds1', ...data })
    );

    const result = await service.update('ds1', {
      config: { baseUrl: 'https://api.example.com', password: 'super-secret-password' }
    });

    const updateCallArgs = (prisma.dataSource.update as any).mock.calls[0][0];
    expect(updateCallArgs.data.config.password).not.toBe('super-secret-password');
    expect(updateCallArgs.data.config.password).toHaveProperty('encrypted');

    expect(result.config.password).toBe('super-secret-password');
  });

  it('findById() returns a decrypted config when the stored row has an encrypted marker object for a sensitive field', async () => {
    const encryptedConfig = await encryptSensitiveFields({
      baseUrl: 'https://api.example.com',
      authToken: 'super-secret-token'
    });
    // Sanity check the fixture itself is actually encrypted, not a passthrough.
    expect(encryptedConfig.authToken).not.toBe('super-secret-token');

    (prisma.dataSource.findUnique as any).mockResolvedValue({
      id: 'ds1',
      tenantId: 'tenant1',
      integrationId: null,
      config: encryptedConfig
    });

    const found = await service.findById('ds1');

    expect(found!.config.baseUrl).toBe('https://api.example.com');
    expect(found!.config.authToken).toBe('super-secret-token');
  });

  it('findAll() returns decrypted configs for every row', async () => {
    const encryptedConfigOne = await encryptSensitiveFields({
      baseUrl: 'https://api.example.com',
      authToken: 'super-secret-token-one'
    });
    const encryptedConfigTwo = await encryptSensitiveFields({
      baseUrl: 'https://api2.example.com',
      authToken: 'super-secret-token-two'
    });

    (prisma.dataSource.findMany as any).mockResolvedValue([
      { id: 'ds1', tenantId: 'tenant1', integrationId: null, config: encryptedConfigOne },
      { id: 'ds2', tenantId: 'tenant1', integrationId: null, config: encryptedConfigTwo }
    ]);

    const rows = await service.findAll('tenant1');

    expect(rows).toHaveLength(2);
    expect(rows[0].config.authToken).toBe('super-secret-token-one');
    expect(rows[1].config.authToken).toBe('super-secret-token-two');
  });
});

describe('DataSourceService tenant scoping', () => {
  let service: DataSourceService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DataSourceService();
    (prisma.dataSource.findUnique as any).mockResolvedValue({
      id: 'ds1',
      tenantId: 'tenant-a',
      integrationId: null,
      config: { type: 'api', baseUrl: 'https://api.example.com' }
    });
  });

  it('findById() returns the row when the caller-supplied tenantId matches', async () => {
    const found = await service.findById('ds1', 'tenant-a');
    expect(found).not.toBeNull();
    expect(found!.id).toBe('ds1');
  });

  it('findById() returns null when the caller-supplied tenantId does not match — a different tenant cannot read this row', async () => {
    const found = await service.findById('ds1', 'tenant-b');
    expect(found).toBeNull();
  });

  it('findById() skips the tenant check entirely when no tenantId is supplied (the public execute() path)', async () => {
    const found = await service.findById('ds1');
    expect(found).not.toBeNull();
  });

  it('findById() treats a data source with no stored tenantId as accessible to any caller', async () => {
    (prisma.dataSource.findUnique as any).mockResolvedValue({
      id: 'ds1',
      tenantId: null,
      integrationId: null,
      config: {}
    });
    const found = await service.findById('ds1', 'any-tenant');
    expect(found).not.toBeNull();
  });

  it('update() rejects with a 404 AppError when the data source belongs to a different tenant', async () => {
    await expect(
      service.update('ds1', { name: 'renamed' }, 'tenant-b')
    ).rejects.toThrow(AppError);
    expect(prisma.dataSource.update).not.toHaveBeenCalled();
  });

  it('delete() rejects with a 404 AppError when the data source belongs to a different tenant', async () => {
    await expect(
      service.delete('ds1', 'tenant-b')
    ).rejects.toThrow(AppError);
    expect(prisma.dataSource.delete).not.toHaveBeenCalled();
  });

  it('execute() with isAuthenticated=true rejects a cross-tenant caller instead of executing against another tenant\'s connection', async () => {
    await expect(
      service.execute('ds1', 'user-in-tenant-b', {}, true, undefined, 'tenant-b')
    ).rejects.toThrow(AppError);
  });

  it('execute() with isAuthenticated=false ignores tenantId entirely (public path has no tenant context of its own)', async () => {
    const mockFetchData = (IntegrationService.prototype.fetchData as any);
    mockFetchData.mockResolvedValue([]);

    // Even though "tenant-b" doesn't match the stored "tenant-a", the public path must not
    // apply the tenant check — it's authorized via the form-schema-reference check instead.
    await expect(
      service.execute('ds1', undefined, {}, false, undefined, 'tenant-b')
    ).resolves.toEqual([]);
  });
});
