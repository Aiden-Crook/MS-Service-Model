import { Response } from 'express';
import { DataSourceController } from '../data-source.controller';
import { DataSourceService } from '../../services/data-source.service';
import { FormService } from '../../services/form.service';
import { AuthenticatedRequest } from '../../types/auth.types';
import { GlobalRole, TenantRole } from '../../types/rbac.types';
import { AppError } from '../../utils/AppError';

jest.mock('../../services/data-source.service');
jest.mock('../../utils/logger');

const mockResponse = (): Response => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res as Response;
};

describe('DataSourceController.execute', () => {
  let controller: DataSourceController;

  beforeEach(() => {
    controller = new DataSourceController();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('succeeds for an anonymous caller whose _formId references this data source (public form-fill)', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: { pages: [{ sections: [{ properties: { dataSource: { dataSourceId: 'ds-1' } } }] }] },
    } as any);
    (DataSourceService.prototype.execute as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'ds-1' },
      query: { _formId: 'form-1' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).not.toHaveBeenCalledWith(401);
    expect(res.status).not.toHaveBeenCalledWith(403);
    expect(DataSourceService.prototype.execute).toHaveBeenCalledWith(
      'ds-1', undefined, expect.objectContaining({ _formId: 'form-1' }), /* isTrustedAdminCall */ false, undefined, undefined, undefined
    );
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
  });

  it('succeeds for a logged-in user filling a DIFFERENT tenant\'s public form — this is the regression the security review flagged: _formId presence, not auth state, must drive the access-control branch', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: { pages: [{ sections: [{ properties: { dataSource: { dataSourceId: 'ds-1' } } }] }] },
    } as any);
    (DataSourceService.prototype.execute as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'ds-1' },
      query: { _formId: 'form-1' },
      user: { userId: 'user-in-tenant-a', role: GlobalRole.USER },
      tenantId: 'tenant-a',
      tenantRole: TenantRole.EDITOR,
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).not.toHaveBeenCalledWith(401);
    expect(res.status).not.toHaveBeenCalledWith(403);
    expect(DataSourceService.prototype.execute).toHaveBeenCalledWith(
      'ds-1', 'user-in-tenant-a', expect.objectContaining({ _formId: 'form-1' }), /* isTrustedAdminCall */ false, undefined, 'tenant-a', undefined
    );
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
  });

  it('sources the query template from the server-loaded form schema for a database data source, not the client request', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: {
        pages: [{ sections: [{ properties: { dataSource: { dataSourceId: 'ds-1', query: 'SELECT id FROM users WHERE status = {{status}}' } } }] }],
      },
    } as any);
    (DataSourceService.prototype.execute as jest.Mock).mockResolvedValue([]);

    const req = {
      params: { id: 'ds-1' },
      query: { _formId: 'form-1', query: "'; DROP TABLE users; --" },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(DataSourceService.prototype.execute).toHaveBeenCalledWith(
      'ds-1', undefined, expect.anything(), false, 'SELECT id FROM users WHERE status = {{status}}', undefined, undefined
    );
  });

  it('returns 403 when _formId is present but the data source is not referenced by that form', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: { pages: [] },
    } as any);

    const req = {
      params: { id: 'ds-1' },
      query: { _formId: 'form-1' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(DataSourceService.prototype.execute).not.toHaveBeenCalled();
  });

  it('returns 403 for an invalid/expired form or wrong password on the public path', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue(null);

    const req = {
      params: { id: 'ds-1' },
      query: { _formId: 'nonexistent-form' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(DataSourceService.prototype.execute).not.toHaveBeenCalled();
  });

  it('returns 401 for an admin/builder-style call (no _formId) with no session at all', async () => {
    const req = {
      params: { id: 'ds-1' },
      query: {},
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(DataSourceService.prototype.execute).not.toHaveBeenCalled();
  });

  it('returns 400 for an authenticated admin/builder call (no _formId) with no tenantId at all', async () => {
    const req = {
      params: { id: 'ds-1' },
      query: {},
      user: { userId: 'user-1', role: GlobalRole.USER },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(DataSourceService.prototype.execute).not.toHaveBeenCalled();
  });

  it('returns 403 for an authenticated admin/builder call (no _formId) whose tenantId is not one they belong to (forged x-tenant-id)', async () => {
    const req = {
      params: { id: 'ds-1' },
      query: {},
      user: { userId: 'attacker', role: GlobalRole.USER },
      tenantId: 'victim-tenant',
      // no tenantRole — not an actual member
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(DataSourceService.prototype.execute).not.toHaveBeenCalled();
  });

  it('allows a genuine tenant member through as a trusted admin/builder call (no _formId)', async () => {
    (DataSourceService.prototype.execute as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'ds-1' },
      query: {},
      user: { userId: 'user-1', role: GlobalRole.USER },
      tenantId: 'tenant-a',
      tenantRole: TenantRole.EDITOR,
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(DataSourceService.prototype.execute).toHaveBeenCalledWith(
      'ds-1', 'user-1', expect.anything(), /* isTrustedAdminCall */ true, undefined, 'tenant-a', undefined
    );
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
  });

  it('allows a global superadmin through as a trusted admin/builder call even without a tenantRole for that tenant', async () => {
    (DataSourceService.prototype.execute as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'ds-1' },
      query: {},
      user: { userId: 'admin', role: GlobalRole.SUPER_ADMIN },
      tenantId: 'any-tenant',
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(DataSourceService.prototype.execute).toHaveBeenCalledWith(
      'ds-1', 'admin', expect.anything(), true, undefined, 'any-tenant', undefined
    );
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
  });

  it('respects the real status code of a thrown AppError from the service layer (e.g. not found)', async () => {
    (DataSourceService.prototype.execute as jest.Mock).mockRejectedValue(new AppError('Data source not found', 404));

    const req = {
      params: { id: 'ds-missing' },
      query: {},
      user: { userId: 'user-1', role: GlobalRole.USER },
      tenantId: 'tenant-a',
      tenantRole: TenantRole.EDITOR,
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.execute(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Data source not found' }));
  });
});
