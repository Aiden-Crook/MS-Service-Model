import { Router } from 'express';
import { folderController } from '../controllers/folder.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Folder CRUD routes
router.post('/', requirePermission(Permission.CREATE_FORMS), folderController.createFolder.bind(folderController));
router.get('/', requirePermission(Permission.VIEW_FORMS), folderController.getUserFolders.bind(folderController));
router.get('/:id', requirePermission(Permission.VIEW_FORMS), folderController.getFolder.bind(folderController));
router.put('/:id', requirePermission(Permission.EDIT_FORMS), folderController.updateFolder.bind(folderController));
router.delete('/:id', requirePermission(Permission.DELETE_FORMS), folderController.deleteFolder.bind(folderController));

// Form movement routes
router.post('/move-form/:formId', requirePermission(Permission.EDIT_FORMS), folderController.moveFormToFolder.bind(folderController));

export default router;
