import { describe, it, expect, jest } from '@jest/globals';
import { requireTenantMembership } from '../auth.middleware';
import { GlobalRole, TenantRole } from '../../types/rbac.types';

function mockRes() {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('requireTenantMembership', () => {
  it('rejects with 401 when there is no authenticated user at all', () => {
    const req: any = {};
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects with 400 when tenantId is missing — omitting the header must not be treated as "skip the check"', () => {
    const req: any = { user: { userId: 'u1', role: GlobalRole.USER } };
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects with 403 when tenantId is present but the caller is not an actual member of that tenant (forged x-tenant-id)', () => {
    // tenantId set, but no tenantRole — this is exactly what authenticateToken produces for a
    // real user hitting a tenant they don't belong to (a forged x-tenant-id header).
    const req: any = { user: { userId: 'attacker', role: GlobalRole.USER }, tenantId: 'victim-tenant' };
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows a genuine tenant member through', () => {
    const req: any = {
      user: { userId: 'u1', role: GlobalRole.USER },
      tenantId: 'tenant-a',
      tenantRole: TenantRole.EDITOR
    };
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('allows a global superadmin through even without a tenantRole for that tenant', () => {
    const req: any = { user: { userId: 'admin', role: GlobalRole.SUPER_ADMIN }, tenantId: 'any-tenant' };
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('allows an org_admin through across tenants, same as superadmin', () => {
    const req: any = { user: { userId: 'orgadmin', role: GlobalRole.ORG_ADMIN } };
    const res = mockRes();
    const next = jest.fn();

    requireTenantMembership(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
