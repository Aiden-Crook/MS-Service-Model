import { Router } from 'express';
import { DocumentController } from '../controllers/document.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { uploadRateLimiter } from '../middleware/rate-limit.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';

const router = Router();
router.use(auditMiddleware('Document'));
const documentController = new DocumentController();

// Public stream route (still requires auth token for security)
router.get('/:id/stream', authenticateToken, documentController.streamDocument);

// Admin routes
router.use(authenticateToken);

router.get('/', documentController.getAllDocuments);
router.get('/:id', documentController.getDocumentById);
router.post('/upload', uploadRateLimiter, documentController.uploadDocument);
router.delete('/:id', documentController.deleteDocument);

export default router;
