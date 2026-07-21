import { describe, it, expect, beforeEach } from '@jest/globals';
import { integrationRepository } from '../integration.repository';
import { prisma } from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    integration: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn()
    }
  }
}));

describe('integrationRepository encryption', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-only';
  });

  it('encrypts sensitive fields before create', async () => {
    (prisma.integration.create as jest.Mock).mockImplementation(({ data }: any) => Promise.resolve({ id: 'int1', ...data }));

    await integrationRepository.create('user1', {
      type: 'rest_api',
      name: 'Test API',
      config: { baseUrl: 'https://api.example.com', token: 'super-secret-token' }
    });

    const createCallArgs = (prisma.integration.create as jest.Mock).mock.calls[0][0];
    expect(createCallArgs.data.config.baseUrl).toBe('https://api.example.com');
    expect(createCallArgs.data.config.token).not.toBe('super-secret-token');
  });

  it('decrypts sensitive fields on findById', async () => {
    (prisma.integration.create as jest.Mock).mockImplementation(({ data }: any) => Promise.resolve({ id: 'int1', ...data }));
    const created = await integrationRepository.create('user1', {
      type: 'rest_api',
      name: 'Test API',
      config: { token: 'super-secret-token' }
    });

    (prisma.integration.findUnique as jest.Mock).mockResolvedValue(created);
    const found = await integrationRepository.findById('int1');

    expect(found!.config.token).toBe('super-secret-token');
  });
});
