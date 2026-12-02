import { Router } from 'express';
import { listAuditLogs } from '../controllers/auditController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('auditLogs', 'view'), listAuditLogs);
export default router;
//# sourceMappingURL=auditRoutes.js.map