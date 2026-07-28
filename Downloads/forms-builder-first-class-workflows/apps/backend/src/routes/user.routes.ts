import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { protect, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
const userController = new UserController();

// Only admins (superadmin, org_admin, org_owner, tenant admin) can list users
router.get('/', protect, requirePermission(Permission.MANAGE_TENANT_MEMBERS), userController.getUsers);

// Create user (admin only)
router.post('/', protect, auditMiddleware('User'), requirePermission(Permission.MANAGE_ORGANIZATION), userController.createUser);

// Get single user
router.get('/:id', protect, requirePermission(Permission.MANAGE_TENANT_MEMBERS), userController.getUser);

// Update user (admin only)
router.put('/:id', protect, auditMiddleware('User'), requirePermission(Permission.MANAGE_ORGANIZATION), userController.updateUser);

// Delete (anonymize) user (admin only)
router.delete('/:id', protect, auditMiddleware('User'), requirePermission(Permission.MANAGE_ORGANIZATION), userController.deleteUser);

export default router;
