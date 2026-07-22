import { FormService } from '../form.service';
import { formRepository } from '../../repositories/form.repository';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';

// Mock dependencies
jest.mock('../../repositories/form.repository');
jest.mock('../../lib/prisma', () => ({
  prisma: {
    tenant: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
    form: {
      count: jest.fn(),
      aggregate: jest.fn(),
    },
  },
}));
jest.mock('../../utils/logger');

describe('FormService', () => {
  let formService: FormService;

  beforeEach(() => {
    formService = new FormService();
    jest.clearAllMocks();
  });

  describe('getWorkflowCount', () => {
    it('should return 0 for null schema', () => {
      // @ts-ignore - reaching into private method for test
      expect(formService.getWorkflowCount(null)).toBe(0);
    });

    it('should return workflow count from object schema', () => {
      const schema = { workflows: [{}, {}] };
      // @ts-ignore
      expect(formService.getWorkflowCount(schema)).toBe(2);
    });

    it('should return workflow count from string schema', () => {
      const schema = JSON.stringify({ workflows: [{}] });
      // @ts-ignore
      expect(formService.getWorkflowCount(schema)).toBe(1);
    });

    it('should return 0 for invalid string schema', () => {
      // @ts-ignore
      expect(formService.getWorkflowCount('invalid json')).toBe(0);
    });
  });

  describe('createForm', () => {
    const userId = 'user-1';
    const tenantId = 'tenant-1';
    const createRequest = {
      title: 'Test Form',
      slug: 'test-form',
      schema: { pages: [{ fields: [] }] },
    };

    it('should create a form when limits are not reached', async () => {
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ organizationId: 'org-1' });
      (prisma.organization.findUnique as jest.Mock).mockResolvedValue({ maxForms: 10, maxWorkflows: 10 });
      (prisma.form.count as jest.Mock).mockResolvedValue(5);
      (formRepository.create as jest.Mock).mockResolvedValue({ id: 'form-1', ...createRequest });

      const result = await formService.createForm(userId, createRequest, tenantId);

      expect(result).toBeDefined();
      expect(result.id).toBe('form-1');
      expect(formRepository.create).toHaveBeenCalled();
    });

    it('should throw AppError when form limit is reached', async () => {
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ organizationId: 'org-1' });
      (prisma.organization.findUnique as jest.Mock).mockResolvedValue({ maxForms: 5, maxWorkflows: 10 });
      (prisma.form.count as jest.Mock).mockResolvedValue(5);

      await expect(formService.createForm(userId, createRequest, tenantId))
        .rejects.toThrow(AppError);
    });
  });

  describe('validateDataSourceAccess', () => {
    it('should return false when the form has no schema', () => {
      expect(formService.validateDataSourceAccess({}, 'ds-1')).toBe(false);
    });

    it('should match the newer dataSourceId shape', () => {
      const form = {
        schema: {
          pages: [
            {
              sections: [
                { properties: { dataSource: { dataSourceId: 'ds-1' } } }
              ]
            }
          ]
        }
      };

      expect(formService.validateDataSourceAccess(form, 'ds-1')).toBe(true);
    });

    it('should match the legacy connectionId shape used by DataSourceSettings.tsx', () => {
      const form = {
        schema: {
          pages: [
            {
              sections: [
                { properties: { dataSource: { connectionId: 'integration-1' } } }
              ]
            }
          ]
        }
      };

      expect(formService.validateDataSourceAccess(form, 'integration-1')).toBe(true);
    });

    it('should return false when neither shape matches the given id', () => {
      const form = {
        schema: {
          pages: [
            {
              sections: [
                { properties: { dataSource: { connectionId: 'integration-1' } } }
              ]
            }
          ]
        }
      };

      expect(formService.validateDataSourceAccess(form, 'some-other-id')).toBe(false);
    });
  });

  describe('getDataSourceQueryTemplate', () => {
    it('extracts the stored query template for a query-mode binding, legacy connectionId shape included', () => {
      const form = {
        schema: {
          pages: [
            {
              sections: [
                {
                  properties: {
                    dataSource: {
                      connectionId: 'integration-1',
                      query: 'SELECT id, name FROM users WHERE status = {{status}}'
                    }
                  }
                }
              ]
            }
          ]
        }
      };

      expect(formService.getDataSourceQueryTemplate(form, 'integration-1'))
        .toBe('SELECT id, name FROM users WHERE status = {{status}}');
    });

    it('returns null when the bound field has no query (e.g. table mode)', () => {
      const form = {
        schema: {
          pages: [
            {
              sections: [
                { properties: { dataSource: { dataSourceId: 'ds-2', table: 'users' } } }
              ]
            }
          ]
        }
      };

      expect(formService.getDataSourceQueryTemplate(form, 'ds-2')).toBeNull();
    });

    it('returns null when no field references the given id at all', () => {
      expect(formService.getDataSourceQueryTemplate({}, 'ds-does-not-exist')).toBeNull();
    });
  });
});
