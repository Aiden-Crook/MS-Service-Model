import { Router } from 'express';
import { PluginController } from '../controllers/plugin.controller';
import { PluginFileController } from '../controllers/plugin-file.controller';
import { authenticateToken, requirePermission } from '../middleware/auth.middleware';
import { Permission } from '../types/rbac.types';
import { uploadRateLimiter } from '../middleware/rate-limit.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';

const router = Router();
const pluginController = new PluginController();
const pluginFileController = new PluginFileController();

// Public, unauthenticated routes - registered before the authenticateToken gate below,
// since an anonymous visitor filling out a public form needs to discover which form-field
// plugins are enabled for that form's tenant, and fetch their scripts, without logging in.
router.get('/public/tenant/:tenantId', pluginController.getPublicPluginsForTenant);
router.get('/:id/script.js', pluginController.getPluginScript);

router.use(authenticateToken);
router.use(auditMiddleware('Plugin'));

// Plugin Store / Installed Routes - must be registered before '/:id' or they'd be
// swallowed as an id param
router.get('/store', pluginController.getStorePlugins);
router.get('/installed', pluginController.getInstalledPlugins);

// Plugin Management Routes
router.get('/', pluginController.getPlugins);
router.get('/:id', pluginController.getPlugin);
router.post('/', requirePermission(Permission.MANAGE_PLUGINS), pluginController.createPlugin);
router.put('/:id', requirePermission(Permission.MANAGE_PLUGINS), pluginController.updatePlugin);
router.delete('/:id', requirePermission(Permission.MANAGE_PLUGINS), pluginController.deletePlugin);
router.post('/:id/install', requirePermission(Permission.MANAGE_PLUGINS), pluginController.installPlugin);

// Plugin File Upload Route
router.post('/files/upload', uploadRateLimiter, requirePermission(Permission.MANAGE_PLUGINS), pluginFileController.uploadPluginFile);

// Plugin Package Install Route (zip containing manifest.json + main script)
router.post('/package', uploadRateLimiter, requirePermission(Permission.MANAGE_PLUGINS), pluginFileController.installPluginPackage);

export default router;
