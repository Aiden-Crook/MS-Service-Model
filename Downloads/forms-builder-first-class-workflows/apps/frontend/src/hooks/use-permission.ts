import { useAuth } from '@/lib/auth';
import { Permission, ROLE_PERMISSIONS, GlobalRole } from '@/types/rbac.types';

export function usePermission() {
  const { user, tenantRole } = useAuth();

  const hasPermission = (requiredPermission: Permission): boolean => {
    if (!user) return false;

    // Superadmin always has access
    if (user.role === GlobalRole.SUPER_ADMIN) {
      return true;
    }

    // If in a tenant context, use tenant role permissions
    if (tenantRole) {
        const permissions = ROLE_PERMISSIONS[tenantRole] || [];
        return permissions.includes(requiredPermission);
    }

    // Fallback to global role permissions
    const permissions = ROLE_PERMISSIONS[user.role] || [];
    return permissions.includes(requiredPermission);
  };

  const hasAnyPermission = (requiredPermissions: Permission[]): boolean => {
    return requiredPermissions.some(permission => hasPermission(permission));
  };

  const hasAllPermissions = (requiredPermissions: Permission[]): boolean => {
    return requiredPermissions.every(permission => hasPermission(permission));
  };

  return {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions
  };
}
