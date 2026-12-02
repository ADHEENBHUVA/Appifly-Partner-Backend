import { Router } from 'express';
import { createFinancialYear, createFinancialYearSchema, getSettings, triggerManualBackup, updateFinancialYearStatus, updateSettings, updateSettingsSchema, } from '../controllers/settingsController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('settings', 'view'), getSettings);
router.patch('/', requirePermission('settings', 'edit'), validateBody(updateSettingsSchema), updateSettings);
router.post('/financial-years', requirePermission('settings', 'edit'), validateBody(createFinancialYearSchema), createFinancialYear);
router.patch('/financial-years/:id', requirePermission('settings', 'edit'), updateFinancialYearStatus);
router.post('/backup', requirePermission('settings', 'edit'), triggerManualBackup);
export default router;
//# sourceMappingURL=settingsRoutes.js.map