import { Router } from 'express';
import {
  approveProfitAllocation,
  createProfitAllocation,
  createProfitAllocationSchema,
  listProfitAllocations,
  updateProfitPercentages,
  updateProfitPercentagesSchema,
} from '../controllers/profitLossController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);
router.get('/', requirePermission('profitLoss', 'view'), listProfitAllocations);
router.put(
  '/ratios',
  requirePermission('profitLoss', 'edit'),
  validateBody(updateProfitPercentagesSchema),
  updateProfitPercentages,
);
router.post(
  '/',
  requirePermission('profitLoss', 'create'),
  validateBody(createProfitAllocationSchema),
  createProfitAllocation,
);
router.post(
  '/:id/approve',
  requirePermission('profitLoss', 'approve'),
  approveProfitAllocation,
);

export default router;
