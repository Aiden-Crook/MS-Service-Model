import { Router } from 'express';
import { formStylePresetController } from '../controllers/form-style-preset.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';

const router = Router();

router.use(authenticateToken);
router.use(auditMiddleware('FormStylePreset'));

router.get('/', formStylePresetController.list.bind(formStylePresetController));
router.post('/', formStylePresetController.create.bind(formStylePresetController));
router.delete('/:id', formStylePresetController.remove.bind(formStylePresetController));

export default router;
