import { Router } from 'express';
import { formController } from '../controllers/form.controller';
import { BackupController } from '../controllers/backup.controller';
import { CommentController } from '../controllers/comment.controller';
import { ScheduleController } from '../controllers/schedule.controller';
import { authenticateToken, optionalAuthenticateToken, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';
import { logger } from '../utils/logger';

const router = Router();

// Public/Available forms routes
router.get('/available', optionalAuthenticateToken, formController.getAvailableForms.bind(formController));
router.get('/:id/public', formController.getPublicForm.bind(formController));
router.post('/:id/submit', formController.submitForm.bind(formController));

// Draft routes (Optional authentication handled in controller)
router.post('/:id/draft', formController.saveDraft.bind(formController));
router.get('/:id/draft', formController.getDraft.bind(formController));

// Revision routes: a submitter editing a submission an approver sent back (token-authenticated, no login)
router.get('/:id/revision', formController.getRevision.bind(formController));
router.post('/:id/revision', formController.submitRevision.bind(formController));

// Page-level approval gating (Optional authentication handled in controller)
router.post('/:id/pages/:pageId/complete', formController.completePageApproval.bind(formController));
router.get('/:id/pages/:pageId/approval-status', formController.getPageApprovalStatus.bind(formController));

// Apply authentication middleware to all routes
router.use((req, res, next) => {
  logger.info(`[FormRoutes] ${req.method} ${req.url}`);
  next();
});
router.use(authenticateToken);
router.use(auditMiddleware('Form'));

// Form CRUD routes
router.get('/deleted', requirePermission(Permission.DELETE_FORMS), formController.getDeletedForms.bind(formController));
router.post('/', requirePermission(Permission.CREATE_FORMS), formController.createForm.bind(formController));
router.put('/:id', requirePermission(Permission.EDIT_FORMS), formController.updateForm.bind(formController));
router.delete('/:id', requirePermission(Permission.DELETE_FORMS), formController.deleteForm.bind(formController));
router.post('/:id/restore', requirePermission(Permission.DELETE_FORMS), formController.restoreForm.bind(formController));
router.post('/:id/publish', requirePermission(Permission.PUBLISH_FORMS), formController.publishForm.bind(formController));
router.post('/:id/revisions/:revisionId/restore', requirePermission(Permission.EDIT_FORMS), formController.restoreRevision.bind(formController));
router.post('/:id/salesforce/install', requirePermission(Permission.EDIT_FORMS), formController.installSalesforcePackage.bind(formController));

// Backup & Schedule Routes
router.get('/:id/backups', requirePermission(Permission.EDIT_FORMS), BackupController.getBackups);
router.post('/:id/backups', requirePermission(Permission.EDIT_FORMS), BackupController.createBackup);
router.delete('/:id/backups/:backupId', requirePermission(Permission.EDIT_FORMS), BackupController.deleteBackup);
router.post('/:id/backups/:backupId/restore', requirePermission(Permission.EDIT_FORMS), BackupController.restoreBackup);
router.get('/:id/schedule', requirePermission(Permission.EDIT_FORMS), BackupController.getSchedule);
router.post('/:id/schedule', requirePermission(Permission.EDIT_FORMS), BackupController.updateSchedule);

// Comment routes: any real tenant member (any role) on the form's tenant can participate -
// see verifyFormMemberAccess in comment.controller.ts for the actual per-form check.
router.get('/:id/comments', requirePermission(Permission.VIEW_FORMS), CommentController.getComments);
router.post('/:id/comments', requirePermission(Permission.VIEW_FORMS), CommentController.createComment);
router.post('/:id/comments/:commentId/replies', requirePermission(Permission.VIEW_FORMS), CommentController.addReply);
router.patch('/:id/comments/:commentId/resolve', requirePermission(Permission.VIEW_FORMS), CommentController.toggleResolve);
router.delete('/:id/comments/:commentId', requirePermission(Permission.VIEW_FORMS), CommentController.deleteComment);

// Form Execution Schedules
router.get('/:id/schedules', requirePermission(Permission.VIEW_FORMS), ScheduleController.getFormSchedules);
router.post('/:id/schedules', requirePermission(Permission.EDIT_FORMS), ScheduleController.createFormSchedule);
router.put('/schedules/:scheduleId', requirePermission(Permission.EDIT_FORMS), ScheduleController.updateFormSchedule);
router.delete('/schedules/:scheduleId', requirePermission(Permission.EDIT_FORMS), ScheduleController.deleteFormSchedule);

// Read routes - Accessible to users with VIEW_FORMS
router.get('/', requirePermission(Permission.VIEW_FORMS), formController.getUserForms.bind(formController)); 
router.get('/submissions', requirePermission(Permission.VIEW_SUBMISSIONS), formController.getUserSubmissions.bind(formController));
router.get('/submissions/:submissionId', requirePermission(Permission.VIEW_SUBMISSIONS), formController.getSubmission.bind(formController));
router.delete('/submissions/:submissionId', requirePermission(Permission.DELETE_SUBMISSIONS), formController.deleteSubmission.bind(formController));
router.get('/:id', requirePermission(Permission.VIEW_FORMS), formController.getForm.bind(formController));
router.get('/:id/revisions', requirePermission(Permission.VIEW_FORMS), formController.getRevisions.bind(formController));

// Authenticated form submission routes (for viewing submissions)
router.get('/:id/submissions', requirePermission(Permission.VIEW_SUBMISSIONS), formController.getFormSubmissions.bind(formController));
router.get('/:id/submissions/count', requirePermission(Permission.VIEW_SUBMISSIONS), formController.getSubmissionCount.bind(formController));

export default router;
