import { Router } from 'express';
import {
  approveTransaction,
  createDeposit,
  createWithdrawal,
  editPendingTransaction,
  getPartnerLedger,
  getTransactionById,
  listPendingApprovals,
  listTransactions,
  rejectTransaction,
  reverseTransaction,
} from '../controllers/transactionController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createDepositSchema,
  createWithdrawalSchema,
  reverseTransactionSchema,
  reviewApprovalSchema,
  updatePendingTransactionSchema,
} from '../validators/transactionValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('transactions', 'view'), listTransactions);
router.get('/approvals/pending', requirePermission('withdrawals', 'view'), listPendingApprovals);
router.get('/ledger/:partnerId', requirePermission('ledger', 'view'), getPartnerLedger);
router.get('/:id', requirePermission('transactions', 'view'), getTransactionById);

router.post(
  '/deposits',
  requirePermission('deposits', 'create'),
  validateBody(createDepositSchema),
  createDeposit,
);

router.post(
  '/withdrawals',
  requirePermission('withdrawals', 'create'),
  validateBody(createWithdrawalSchema),
  createWithdrawal,
);

router.post(
  '/:id/approve',
  requirePermission('withdrawals', 'approve'),
  validateBody(reviewApprovalSchema),
  approveTransaction,
);

router.post(
  '/:id/reject',
  requirePermission('withdrawals', 'approve'),
  validateBody(reviewApprovalSchema),
  rejectTransaction,
);

router.patch(
  '/:id',
  requirePermission('transactions', 'edit'),
  validateBody(updatePendingTransactionSchema),
  editPendingTransaction,
);

router.post(
  '/:id/reverse',
  requirePermission('transactions', 'reverse'),
  validateBody(reverseTransactionSchema),
  reverseTransaction,
);

export default router;
