import { Router } from 'express';
import {
  allocateAdvance,
  allocateAdvanceSchema,
  clearCheque,
  createClientPayment,
  createClientPaymentSchema,
  createRefund,
  createRefundSchema,
  deletePayment,
  getClientLedger,
  getOutstandingDashboard,
  listAdvanceAllocations,
  listClientPayments,
  listRefunds,
  restoreReversedPayment,
  reversePayment,
} from '../controllers/clientPaymentController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('clientPayments', 'view'), listClientPayments);
router.post(
  '/',
  requirePermission('clientPayments', 'create'),
  validateBody(createClientPaymentSchema),
  createClientPayment,
);
router.post('/:id/clear-cheque', requirePermission('clientPayments', 'approve'), clearCheque);
router.post('/:id/reverse', requirePermission('clientPayments', 'reverse'), reversePayment);
router.post('/:id/restore', requirePermission('clientPayments', 'approve'), restoreReversedPayment);
router.delete('/:id', requirePermission('clientPayments', 'reverse'), deletePayment);

router.get('/advances/allocations', requirePermission('clientPayments', 'view'), listAdvanceAllocations);
router.post(
  '/advances/allocate',
  requirePermission('clientPayments', 'create'),
  validateBody(allocateAdvanceSchema),
  allocateAdvance,
);

router.get('/refunds', requirePermission('clientRefunds', 'view'), listRefunds);
router.post(
  '/refunds',
  requirePermission('clientRefunds', 'create'),
  validateBody(createRefundSchema),
  createRefund,
);

router.get('/ledger/:clientId', requirePermission('clientPayments', 'view'), getClientLedger);
router.get('/outstanding', requirePermission('clientPayments', 'view'), getOutstandingDashboard);

export default router;
