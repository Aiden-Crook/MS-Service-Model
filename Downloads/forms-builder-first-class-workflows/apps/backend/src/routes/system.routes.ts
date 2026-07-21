import express from 'express';
import { SystemController } from '../controllers/system.controller';
import { protect, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = express.Router();

// Public routes for system initialization
router.get('/init-status', SystemController.checkInit);
router.post('/setup', SystemController.setup);
router.post('/migrate', SystemController.migrate);

// All system routes should be protected and restricted to superadmins
router.use(protect);
router.use(requirePermission(Permission.MANAGE_SYSTEM));

router.get('/stats', SystemController.getStats);
router.get('/scheduler', SystemController.getSchedulerStatus);
router.get('/queue', SystemController.getQueueMetrics);
router.get('/metrics', SystemController.getDetailedMetrics);
router.get('/health', SystemController.getDetailedHealth);
router.get('/performance', SystemController.getPerformanceMetrics);
router.post('/reseed', SystemController.migrate); // Re-use migrate to reseed features safely

export default router;
