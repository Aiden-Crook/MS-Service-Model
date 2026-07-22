import { Response } from 'express';
import { IntegrationController } from '../integration.controller';
import { integrationService } from '../../services/integration.service';
import { FormService } from '../../services/form.service';
import { AuthenticatedRequest } from '../../types/auth.types';

jest.mock('../../services/integration.service');
jest.mock('../../utils/logger');

const mockResponse = (): Response => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res as Response;
};

describe('IntegrationController.fetchData', () => {
  let controller: IntegrationController;

  beforeEach(() => {
    controller = new IntegrationController();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('(a) returns 401 for an unauthenticated request with no _formId', async () => {
    const req = {
      params: { id: 'integration-1' },
      body: {},
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.fetchData(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('Unauthorized') })
    );
    expect(integrationService.fetchData).not.toHaveBeenCalled();
  });

  it('(b) returns 403 for an unauthenticated request whose form does not reference the integration', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: { pages: [] },
    } as any);
    jest.spyOn(FormService.prototype, 'validateDataSourceAccess').mockReturnValue(false);

    const req = {
      params: { id: 'integration-1' },
      body: { _formId: 'form-1' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.fetchData(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(integrationService.fetchData).not.toHaveBeenCalled();
  });

  it('(c) succeeds for an unauthenticated request whose form references the integration via legacy connectionId', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue({
      id: 'form-1',
      schema: {
        pages: [
          { sections: [{ properties: { dataSource: { connectionId: 'integration-1' } } }] },
        ],
      },
    } as any);
    // Use the real validateDataSourceAccess implementation (not mocked) so this test
    // also proves the connectionId match works end-to-end through the controller.
    (integrationService.fetchData as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'integration-1' },
      body: { _formId: 'form-1' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.fetchData(req, res);

    expect(res.status).not.toHaveBeenCalledWith(401);
    expect(res.status).not.toHaveBeenCalledWith(403);
    expect(integrationService.fetchData).toHaveBeenCalledWith('integration-1', undefined, { query: undefined });
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
  });

  it('(d) succeeds for an authenticated request without requiring _formId', async () => {
    const getPublicFormSpy = jest.spyOn(FormService.prototype, 'getPublicForm');
    (integrationService.fetchData as jest.Mock).mockResolvedValue([{ foo: 'bar' }]);

    const req = {
      params: { id: 'integration-1' },
      body: {},
      user: { userId: 'user-1' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.fetchData(req, res);

    expect(integrationService.fetchData).toHaveBeenCalledWith('integration-1', 'user-1', { query: undefined });
    expect(res.json).toHaveBeenCalledWith([{ foo: 'bar' }]);
    expect(getPublicFormSpy).not.toHaveBeenCalled();
  });

  it('returns 403 for an unauthenticated request with an invalid/expired form/password', async () => {
    jest.spyOn(FormService.prototype, 'getPublicForm').mockResolvedValue(null);

    const req = {
      params: { id: 'integration-1' },
      body: { _formId: 'nonexistent-form' },
    } as unknown as AuthenticatedRequest;
    const res = mockResponse();

    await controller.fetchData(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(integrationService.fetchData).not.toHaveBeenCalled();
  });
});
