import { Router } from 'express';
import { DocGenController } from '../controllers/docgen.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';

const router = Router();
router.use(auditMiddleware('DocGen'));
const docGenController = new DocGenController();

router.use(authenticateToken);

router.post('/generate', docGenController.generateDocument);
router.post('/generate/pdf', docGenController.generatePdf);
router.post('/generate/docx', docGenController.generateDocx);
router.post('/validate', docGenController.validateTemplate);
router.get('/formats', docGenController.getSupportedFormats);

router.get('/templates', docGenController.getAllTemplates);
router.get('/templates/:id', docGenController.getTemplateById);
router.post('/templates', docGenController.createTemplate);
router.put('/templates/:id', docGenController.updateTemplate);
router.delete('/templates/:id', docGenController.deleteTemplate);
router.post('/templates/:templateId/render', docGenController.renderTemplate);
router.post('/templates/:templateId/validate', docGenController.validateTemplateData);
router.get('/templates/:templateId/preview', docGenController.getTemplatePreview);
router.post('/templates/:templateId/stream', docGenController.streamDocumentPreview);
router.post('/templates/from-text', docGenController.createTemplateFromText);
router.post('/templates/empty', docGenController.createEmptyTemplate);

router.post('/upload', DocGenController.upload, docGenController.uploadDocument);

export default router;
