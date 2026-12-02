import { Router } from 'express';
import { getClientReport } from '../controllers/clientReportController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
const router = Router();
router.use(authenticate);
router.get('/:type', requirePermission('clientReports', 'view'), getClientReport);
export default router;
//# sourceMappingURL=clientReportRoutes.js.map