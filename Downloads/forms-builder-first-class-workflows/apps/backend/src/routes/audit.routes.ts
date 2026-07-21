import { Router } from 'express';
import { AuditController } from '../controllers/audit.controller';
import { protect, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
const auditController = new AuditController();

// Get all logs (Super Admin only)
router.get('/', protect, requirePermission(Permission.MANAGE_SYSTEM), auditController.getAllLogs);

export default router;
