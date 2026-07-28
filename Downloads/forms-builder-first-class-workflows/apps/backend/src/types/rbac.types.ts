export enum GlobalRole {
  SUPER_ADMIN = 'superadmin',
  ORG_ADMIN = 'org_admin',
  ORG_OWNER = 'org_owner',
  USER = 'user',
}

export enum TenantRole {
  ADMIN = 'admin',
  EDITOR = 'editor',
  VIEWER = 'viewer',
}

export enum Permission {
  // System Level
  MANAGE_SYSTEM = 'manage_system',

  // Organization Level
  MANAGE_ORGANIZATION = 'manage_organization',
  MANAGE_TENANTS = 'manage_tenants',
  
  // Tenant Level - Settings
  MANAGE_TENANT_SETTINGS = 'manage_tenant_settings',
  MANAGE_TENANT_MEMBERS = 'manage_tenant_members',

  // Forms
  VIEW_FORMS = 'view_forms',
  CREATE_FORMS = 'create_forms',
  EDIT_FORMS = 'edit_forms',
  DELETE_FORMS = 'delete_forms',
  PUBLISH_FORMS = 'publish_forms',

  // Submissions
  VIEW_SUBMISSIONS = 'view_submissions',
  DELETE_SUBMISSIONS = 'delete_submissions',
  EXPORT_SUBMISSIONS = 'export_submissions',

  // Content / Assets
  MANAGE_CONTENT = 'manage_content',
  MANAGE_IMAGES = 'manage_images',
  
  // Workflows
  MANAGE_WORKFLOWS = 'manage_workflows',

  // Plugins
  MANAGE_PLUGINS = 'manage_plugins',
}

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  [GlobalRole.SUPER_ADMIN]: Object.values(Permission), // All permissions
  [GlobalRole.ORG_OWNER]: Object.values(Permission), // All permissions (contextualized later)
  [GlobalRole.ORG_ADMIN]: Object.values(Permission), // All permissions (contextualized later)
  
  [TenantRole.ADMIN]: [
    Permission.MANAGE_TENANT_SETTINGS,
    Permission.MANAGE_TENANT_MEMBERS,
    Permission.VIEW_FORMS,
    Permission.CREATE_FORMS,
    Permission.EDIT_FORMS,
    Permission.DELETE_FORMS,
    Permission.PUBLISH_FORMS,
    Permission.VIEW_SUBMISSIONS,
    Permission.DELETE_SUBMISSIONS,
    Permission.EXPORT_SUBMISSIONS,
    Permission.MANAGE_CONTENT,
    Permission.MANAGE_IMAGES,
    Permission.MANAGE_WORKFLOWS,
  ],
  
  [TenantRole.EDITOR]: [
    Permission.VIEW_FORMS,
    Permission.CREATE_FORMS,
    Permission.EDIT_FORMS,
    Permission.PUBLISH_FORMS,
    Permission.VIEW_SUBMISSIONS,
    Permission.EXPORT_SUBMISSIONS,
    Permission.MANAGE_CONTENT,
    Permission.MANAGE_IMAGES,
    Permission.MANAGE_WORKFLOWS,
  ],
  
  [TenantRole.VIEWER]: [
    Permission.VIEW_FORMS,
    Permission.VIEW_SUBMISSIONS,
  ],
  
  [GlobalRole.USER]: [], // Base user has no inherent permissions without a tenant role
};

// The tenant-role picker UI (and SSO auto-provisioning) uses 'member' for what this table
// calls 'editor' — the middle tier between Viewer and Admin. Alias it here so any
// TenantMember with role 'member' gets real permissions instead of silently falling back
// to [] via `ROLE_PERMISSIONS[tenantMember.role] || []`.
ROLE_PERMISSIONS['member'] = ROLE_PERMISSIONS[TenantRole.EDITOR];
