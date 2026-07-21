import { Router } from 'express';
import { FragmentController } from '../controllers/fragment.controller';
import { FragmentService } from '../services/fragment.service';
import { FragmentRepository } from '../repositories/fragment.repository';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();

// Initialize dependencies
const fragmentRepository = new FragmentRepository();
const fragmentService = new FragmentService(fragmentRepository);
const fragmentController = new FragmentController(fragmentService);

// Public routes (for form embedding)
router.get('/:id/public', fragmentController.getFragmentForEmbedding.bind(fragmentController));

// Authenticated routes
router.use(authenticateToken);

// Create, Update, Delete Fragments - Requires CREATE_FORMS/EDIT_FORMS or maybe separate fragment permissions?
// Fragments are part of form building, so usually same people who can edit forms can edit fragments.
// But the original code said 'admin'.
// Let's assume EDIT_FORMS is sufficient for fragments as they are form components.
// Or maybe define MANAGE_FRAGMENTS?
// For now, let's reuse EDIT_FORMS for mutation, VIEW_FORMS for reading.

router.post('/', requirePermission(Permission.CREATE_FORMS), fragmentController.createFragment.bind(fragmentController));
router.get('/my', requirePermission(Permission.VIEW_FORMS), fragmentController.getUserFragments.bind(fragmentController));
router.get('/available', requirePermission(Permission.VIEW_FORMS), fragmentController.getAvailableFragments.bind(fragmentController));
router.get('/search', requirePermission(Permission.VIEW_FORMS), fragmentController.searchFragments.bind(fragmentController));
router.get('/categories', requirePermission(Permission.VIEW_FORMS), fragmentController.getCategories.bind(fragmentController));
router.get('/:id', requirePermission(Permission.VIEW_FORMS), fragmentController.getFragment.bind(fragmentController));
router.put('/:id', requirePermission(Permission.EDIT_FORMS), fragmentController.updateFragment.bind(fragmentController));
router.delete('/:id', requirePermission(Permission.DELETE_FORMS), fragmentController.deleteFragment.bind(fragmentController));
router.post('/:id/duplicate', requirePermission(Permission.CREATE_FORMS), fragmentController.duplicateFragment.bind(fragmentController));
router.patch('/:id/publish', requirePermission(Permission.PUBLISH_FORMS), fragmentController.publishFragment.bind(fragmentController));

export default router;
