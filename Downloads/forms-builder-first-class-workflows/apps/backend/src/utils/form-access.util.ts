import { AuthenticatedRequest } from '../types/auth.types';
import { formService } from '../services/form.service';

// requirePermission() route middleware only checks the caller's ROLE holds a given permission
// somewhere - it has no idea which specific form is being targeted, so on its own it lets any
// editor-role user act on ANY form in ANY tenant just by guessing/enumerating ids. These helpers
// close that gap by verifying the caller actually owns or belongs to THIS form's tenant.
export interface FormAccessResult {
  allowed: boolean;
  status: number;
  error?: string;
}

async function loadFormForAccessCheck(req: AuthenticatedRequest, formId: string) {
  const userId = req.user?.userId;
  if (!userId) {
    return { userId: null, form: null, denied: { allowed: false, status: 401, error: 'Unauthorized' } as FormAccessResult };
  }
  const form = await formService.getForm(formId);
  if (!form) {
    return { userId, form: null, denied: { allowed: false, status: 404, error: 'Form not found' } as FormAccessResult };
  }
  return { userId, form, denied: null as FormAccessResult | null };
}

// For management-tier operations (backup restore/delete, etc.) - only the form's owner, a
// superadmin, or a tenant admin/owner may act.
export async function verifyFormManageAccess(req: AuthenticatedRequest, formId: string): Promise<FormAccessResult> {
  const { userId, form, denied } = await loadFormForAccessCheck(req, formId);
  if (denied) return denied;

  const userRole = req.user?.role;
  const tenantId = req.tenantId;
  const tenantRole = req.tenantRole;

  if (
    form!.userId === userId ||
    userRole === 'superadmin' ||
    (tenantId && form!.tenantId === tenantId && (tenantRole === 'admin' || tenantRole === 'owner'))
  ) {
    return { allowed: true, status: 200 };
  }
  return { allowed: false, status: 403, error: 'Access denied' };
}

// For collaborative, non-destructive features (comments) - any real tenant member (any role)
// on the form's own tenant should be able to participate, not just admins/owners.
export async function verifyFormMemberAccess(req: AuthenticatedRequest, formId: string): Promise<FormAccessResult> {
  const { userId, form, denied } = await loadFormForAccessCheck(req, formId);
  if (denied) return denied;

  const userRole = req.user?.role;
  const tenantId = req.tenantId;
  const tenantRole = req.tenantRole;

  if (
    form!.userId === userId ||
    userRole === 'superadmin' ||
    (tenantId && form!.tenantId === tenantId && !!tenantRole)
  ) {
    return { allowed: true, status: 200 };
  }
  return { allowed: false, status: 403, error: 'Access denied' };
}
