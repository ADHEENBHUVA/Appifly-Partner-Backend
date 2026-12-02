import { Router } from 'express';
import { getClientBusinessDashboard, getMainDashboard, getPartnerDashboard, } from '../controllers/dashboardController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
const router = Router();
router.use(authenticate);
router.get('/main', requirePermission('transactions', 'view'), getMainDashboard);
router.get('/clients', requirePermission('clients', 'view'), getClientBusinessDashboard);
router.get('/partner/:partnerId', requirePermission('partners', 'view'), getPartnerDashboard);
export default router;
//# sourceMappingURL=dashboardRoutes.js.map