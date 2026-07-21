import { Router } from 'express';
import { FeatureController } from '../controllers/feature.controller';
import { protect, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
const featureController = new FeatureController();

// All routes are protected
router.use(protect);

// Global features (Super Admin)
router.get('/', requirePermission(Permission.MANAGE_SYSTEM), featureController.getAll.bind(featureController));

// Organization specific features
// GET: Any authenticated user can view their own organization's features
router.get('/organization/:organizationId', featureController.getByOrganization.bind(featureController));
// POST: Only users with MANAGE_ORGANIZATION permission can update features
router.post('/organization/:organizationId', requirePermission(Permission.MANAGE_ORGANIZATION), featureController.updateOrganizationFeatures.bind(featureController));

// Usage logging (Any authenticated user)
router.post('/log-usage', featureController.logUsage.bind(featureController));

export default router;
