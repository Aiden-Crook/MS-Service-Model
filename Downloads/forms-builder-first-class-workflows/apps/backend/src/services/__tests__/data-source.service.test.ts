import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { DataSourceService } from '../data-source.service';
import { prisma } from '../../lib/prisma';
import { IntegrationService } from '../integration.service';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    dataSource: {
      findUnique: jest.fn()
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
});
