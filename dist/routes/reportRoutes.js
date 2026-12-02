import { Router } from 'express';
import { getReport } from '../controllers/reportController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
const router = Router();
router.use(authenticate);
router.get('/:type', requirePermission('reports', 'view'), getReport);
export default router;
//# sourceMappingURL=reportRoutes.js.map