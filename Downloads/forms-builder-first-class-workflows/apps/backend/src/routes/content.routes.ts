import { Router } from 'express';
import { ContentController } from '../controllers/content.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
const contentController = new ContentController();

// Public routes - no auth required for viewing published content
router.get('/', contentController.getAllContent);
router.get('/section/:section', contentController.getContentBySection);
router.get('/slug/:slug', contentController.getContentBySlug);
router.get('/:id', contentController.getContentById);

// Admin routes - require authentication
router.post('/', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.createContent);
router.put('/:id', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.updateContent);
router.delete('/:id', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.deleteContent);

// Image association routes
router.post('/:id/images', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.attachImage);
router.delete('/:id/images/:imageId', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.detachImage);
router.put('/:id/images/:imageId/order', authenticateToken, requirePermission(Permission.MANAGE_CONTENT), contentController.updateImageOrder);

export { router as contentRoutes };
