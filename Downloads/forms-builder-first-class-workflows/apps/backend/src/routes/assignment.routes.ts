import { Router } from 'express';
import { approvalController } from '../controllers/approval.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// Protected routes - Must be defined before parameterized routes to avoid collision
router.get('/my', authenticateToken, approvalController.getMyAssignments.bind(approvalController));

// Public routes (triggered by form workflows)
router.post('/', approvalController.createAssignment.bind(approvalController));
router.get('/:id', approvalController.getAssignment.bind(approvalController)); // Public for now to allow access via link

export default router;
