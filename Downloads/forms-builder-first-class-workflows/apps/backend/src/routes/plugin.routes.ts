import { Router } from 'express';
import { PluginController } from '../controllers/plugin.controller';
import { PluginFileController } from '../controllers/plugin-file.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';
import { uploadRateLimiter } from '../middleware/rate-limit.middleware';

const router = Router();
const pluginController = new PluginController();
const pluginFileController = new PluginFileController();

router.use(authenticateToken);

// Plugin Registry Routes
// router.get('/registry', pluginController.getRegistryPlugins);
// router.post('/registry/install', requirePermission(Permission.MANAGE_PLUGINS), pluginController.installPlugin);

// Plugin Management Routes
router.get('/', pluginController.getPlugins);
router.get('/:id', pluginController.getPlugin);
router.post('/', requirePermission(Permission.MANAGE_PLUGINS), pluginController.createPlugin);
router.put('/:id', requirePermission(Permission.MANAGE_PLUGINS), pluginController.updatePlugin);
router.delete('/:id', requirePermission(Permission.MANAGE_PLUGINS), pluginController.deletePlugin);
// router.post('/:id/toggle', requirePermission(Permission.MANAGE_PLUGINS), pluginController.togglePlugin);

// Plugin File Upload Route
router.post('/files/upload', uploadRateLimiter, requirePermission(Permission.MANAGE_PLUGINS), pluginFileController.uploadPluginFile);

export default router;
