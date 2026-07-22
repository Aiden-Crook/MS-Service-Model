import { Router } from 'express';
import { integrationController } from '../controllers/integration.controller';
import { authenticateToken, optionalAuthenticateToken, requirePermission } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';
import { Permission } from '../types/rbac.types';

const router = Router();

router.post('/:id/fetch-data', optionalAuthenticateToken, integrationController.fetchData);

// Apply auth middleware to all routes
router.use(authenticateToken);
router.use(auditMiddleware('Integration'));

// All integration routes should be restricted to admin (MANAGE_TENANT_SETTINGS)
router.use(requirePermission(Permission.MANAGE_TENANT_SETTINGS));

router.get('/', integrationController.getIntegrations);
router.post('/upload', ...integrationController.uploadFile);
router.get('/salesforce/auth-url', integrationController.getSalesforceAuthUrl);
router.post('/salesforce/exchange', integrationController.exchangeSalesforceCode);
router.get('/google/auth-url', integrationController.getGoogleAuthUrl);
router.post('/google/exchange', integrationController.exchangeGoogleCode);
router.get('/microsoft/auth-url', integrationController.getMicrosoftAuthUrl);
router.post('/microsoft/exchange', integrationController.exchangeMicrosoftCode);
router.get('/:id', integrationController.getIntegration);
router.get('/:id/objects', integrationController.getIntegrationObjects);
router.get('/:id/objects/:objectName/fields', integrationController.getIntegrationObjectFields);
router.post('/', integrationController.createIntegration);
router.post('/test-connection', integrationController.testConnection);
router.put('/:id', integrationController.updateIntegration);
router.delete('/:id', integrationController.deleteIntegration);

export default router;
