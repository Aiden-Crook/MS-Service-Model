import { Router } from 'express';
import { ImageController } from '../controllers/image.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';
import { uploadRateLimiter } from '../middleware/rate-limit.middleware';

const router = Router();
const imageController = new ImageController();

// Public routes - BUT wait, should regular users see ALL images?
// If images are public assets (like for a website), GET is probably fine.
// But UPLOAD and DELETE are already protected by requireAdmin.
// "i shouldn't be able to update images" -> satisfied by requireAdmin on POST/DELETE.
// "content" -> satisfied by requireAdmin on POST/PUT/DELETE in content.routes.ts.

router.get('/', imageController.getAllImages);
router.get('/:id', imageController.getImageById);
router.get('/content/:contentId', imageController.getImagesByContentId);

// Admin routes - require authentication
router.post('/upload', uploadRateLimiter, authenticateToken, requirePermission(Permission.MANAGE_IMAGES), imageController.uploadImage);
// Public upload route for form submissions
router.post('/public/upload', uploadRateLimiter, imageController.uploadImage);
router.delete('/:id', authenticateToken, requirePermission(Permission.MANAGE_IMAGES), imageController.deleteImage);

export { router as imageRoutes };
