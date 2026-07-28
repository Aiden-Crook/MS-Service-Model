import { Router } from 'express';
import { DataSourceController } from '../controllers/data-source.controller';
import { protect, optionalAuthenticateToken, requireTenantMembership } from '../middleware/auth.middleware';
import { auditMiddleware } from '../middleware/audit.middleware';

const router = Router();
const controller = new DataSourceController();

router.get('/:id/execute', optionalAuthenticateToken, controller.execute);

router.use(protect);
router.use(requireTenantMembership);
router.use(auditMiddleware('DataSource'));

router.post('/', controller.create);
router.get('/', controller.getAll);
router.get('/:id', controller.getOne);
router.put('/:id', controller.update);
router.delete('/:id', controller.delete);
router.post('/:id/schema/discover', controller.discoverSchema);
router.post('/schema/discover', controller.discoverSchema); // For preview before creating
router.put('/:id/schema', controller.saveSchema);

export default router;
