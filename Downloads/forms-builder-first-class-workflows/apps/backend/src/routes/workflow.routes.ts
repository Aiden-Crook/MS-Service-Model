import { Router } from 'express';
import { workflowController } from '../controllers/workflow.controller';
import { WorkflowDefinitionController } from '../controllers/workflow-definition.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();
router.use(auditMiddleware('Workflow'));
const definitionController = new WorkflowDefinitionController();

// Workflow Definitions (CRUD)
router.post('/definitions', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), definitionController.create.bind(definitionController));
router.get('/definitions', authenticateToken, requirePermission(Permission.VIEW_FORMS), definitionController.list.bind(definitionController));
router.get('/definitions/:id', authenticateToken, requirePermission(Permission.VIEW_FORMS), definitionController.get.bind(definitionController));
router.put('/definitions/:id', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), definitionController.update.bind(definitionController));
router.delete('/definitions/:id', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), definitionController.delete.bind(definitionController));
router.post('/definitions/:id/execute', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), definitionController.execute.bind(definitionController));

// Workflow execution routes might be called by system or authenticated users
// executeAction seems like an internal webhook or manual trigger?
// testWorkflow implies editing/testing.

router.post('/execute-action', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), workflowController.executeAction.bind(workflowController));
router.post('/test', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), workflowController.testWorkflow.bind(workflowController));
router.get('/submissions/:submissionId/executions', authenticateToken, requirePermission(Permission.VIEW_SUBMISSIONS), workflowController.getExecutions.bind(workflowController));
router.post('/executions/:id/retry', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), workflowController.retryExecution.bind(workflowController));
router.post('/executions/:id/cancel', authenticateToken, requirePermission(Permission.MANAGE_WORKFLOWS), workflowController.cancelExecution.bind(workflowController));
router.get('/download/:filename', authenticateToken, requirePermission(Permission.VIEW_SUBMISSIONS), workflowController.downloadFile.bind(workflowController)); // Assuming downloads are related to submissions/workflows

// Public or specific token route?
// handleApprovalDecision uses a token, so it might be public or protected by token logic
router.post('/approvals/:token/decide', workflowController.handleApprovalDecision.bind(workflowController));

export default router;
