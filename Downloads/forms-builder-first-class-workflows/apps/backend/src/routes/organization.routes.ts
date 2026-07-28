import { Router } from 'express';
import { OrganizationController } from '../controllers/organization.controller';
import { AuditController } from '../controllers/audit.controller';
import { protect, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
const organizationController = new OrganizationController();
const auditController = new AuditController();

// Public routes
router.get('/public/tenant/:slug', organizationController.getPublicTenant);

// Organization routes
router.get('/', protect, requirePermission(Permission.MANAGE_SYSTEM), organizationController.getAll);
router.post('/', protect, auditMiddleware('Organization'), requirePermission(Permission.MANAGE_SYSTEM), organizationController.create);
router.get('/:id', protect, organizationController.get);
router.patch('/:id', protect, auditMiddleware('Organization'), requirePermission(Permission.MANAGE_ORGANIZATION), organizationController.update);
router.get('/:id/usage', protect, requirePermission(Permission.MANAGE_ORGANIZATION), organizationController.getUsage);
router.post('/:id/sync-usage', protect, requirePermission(Permission.MANAGE_ORGANIZATION), organizationController.syncUsage);
router.delete('/:id', protect, auditMiddleware('Organization'), requirePermission(Permission.MANAGE_SYSTEM), organizationController.delete);

// Audit Logs
router.get('/:organizationId/audit-logs', protect, requirePermission(Permission.MANAGE_ORGANIZATION), auditController.getOrganizationLogs);

// Tenant routes under organization
router.post('/:organizationId/tenants', protect, auditMiddleware('Tenant'), requirePermission(Permission.MANAGE_TENANTS), organizationController.createTenant);
router.get('/:organizationId/tenants', protect, organizationController.getTenants);
router.get('/:organizationId/tenants/:tenantId', protect, organizationController.getTenant);
router.patch('/:organizationId/tenants/:tenantId', protect, auditMiddleware('Tenant'), requirePermission(Permission.MANAGE_TENANTS), organizationController.updateTenant);
router.delete('/:organizationId/tenants/:tenantId', protect, auditMiddleware('Tenant'), requirePermission(Permission.MANAGE_TENANTS), organizationController.deleteTenant);

export default router;
