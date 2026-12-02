import { Router } from 'express';
import {
  createBankAccount,
  createBankAccountSchema,
  createInternalTransfer,
  getAccountHistory,
  getCashFlowStatement,
  listBankAndCashAccounts,
  reconcileAccount,
  reconcileAccountSchema,
  updateBankAccount,
  updateBankAccountSchema,
} from '../controllers/bankingController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { internalTransferSchema } from '../validators/transactionValidators.js';

const router = Router();

router.use(authenticate);

router.get('/accounts', requirePermission('banking', 'view'), listBankAndCashAccounts);
router.post(
  '/bank-accounts',
  requirePermission('banking', 'create'),
  validateBody(createBankAccountSchema),
  createBankAccount,
);
router.patch(
  '/bank-accounts/:id',
  requirePermission('banking', 'edit'),
  validateBody(updateBankAccountSchema),
  updateBankAccount,
);
router.post(
  '/transfers',
  requirePermission('banking', 'create'),
  validateBody(internalTransferSchema),
  createInternalTransfer,
);
router.post(
  '/reconcile',
  requirePermission('banking', 'edit'),
  validateBody(reconcileAccountSchema),
  reconcileAccount,
);
router.get('/accounts/:kind/:id/history', requirePermission('banking', 'view'), getAccountHistory);
router.get('/cash-flow', requirePermission('banking', 'view'), getCashFlowStatement);

export default router;
