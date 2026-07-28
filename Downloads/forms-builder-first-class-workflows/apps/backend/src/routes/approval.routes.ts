import { Router } from 'express';
import { approvalController } from '../controllers/approval.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
router.use(auditMiddleware('Approval'));

// Public routes (triggered by form workflows)
router.post('/start', approvalController.startApproval.bind(approvalController));
router.get('/public/:token', approvalController.getPublicApproval.bind(approvalController));
router.post('/public/:token', approvalController.submitPublicApproval.bind(approvalController));

// Protected routes (for approvers/admins)
router.use(authenticateToken);

// getMyApprovals: Users should see their own approvals.
// This implies anyone logged in can see "My Approvals".
// But is there a permission for "Approving"?
// Approvals are assigned to users. If a user is assigned an approval, they should see it.
// Is "VIEW_SUBMISSIONS" required? Or is "Approvals" a separate concept?
// If I am a "Viewer", can I approve things if assigned? Probably yes.
// So maybe no specific permission required for "getMyApprovals" other than being a valid user.
// But updateStatus?
// If I am assigned, I can update status.
// So access control is likely in the controller (checking if user is the assignee).

// However, we should probably require at least some tenant access?
// If the approval is within a tenant context.

router.get('/my', approvalController.getMyApprovals.bind(approvalController));
router.put('/:id/status', approvalController.updateStatus.bind(approvalController));
router.get('/submissions/:submissionId/return-targets', approvalController.getReturnTargets.bind(approvalController));

export default router;
