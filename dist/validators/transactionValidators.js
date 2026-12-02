import { z } from 'zod';
import { DEPOSIT_CATEGORIES, PAYMENT_METHODS, WITHDRAWAL_CATEGORIES, } from '../models/Transaction.js';
export const createDepositSchema = z.object({
    partnerId: z.string().min(1),
    amountRupees: z.coerce.number().positive('Amount must be greater than zero'),
    depositDate: z.string().min(1),
    paymentMethod: z.enum(PAYMENT_METHODS),
    bankAccountId: z.string().optional(),
    cashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().max(100).optional(),
    category: z.enum(DEPOSIT_CATEGORIES),
    description: z.string().trim().min(1, 'Description is required').max(500),
    notes: z.string().trim().max(1000).optional(),
    attachmentDocumentId: z.string().optional(),
    idempotencyKey: z.string().trim().max(120).optional(),
});
export const createWithdrawalSchema = z.object({
    partnerId: z.string().min(1),
    amountRupees: z.coerce.number().positive('Amount must be greater than zero'),
    withdrawalDate: z.string().min(1),
    paymentMethod: z.enum(PAYMENT_METHODS),
    bankAccountId: z.string().optional(),
    cashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().max(100).optional(),
    category: z.enum(WITHDRAWAL_CATEGORIES),
    description: z.string().trim().min(1, 'Description is required').max(500),
    notes: z.string().trim().max(1000).optional(),
    attachmentDocumentId: z.string().optional(),
    idempotencyKey: z.string().trim().max(120).optional(),
    autoApproveIfPermitted: z.boolean().optional().default(false),
});
export const reviewApprovalSchema = z.object({
    reason: z.string().trim().max(500).optional(),
});
export const updatePendingTransactionSchema = z.object({
    amountRupees: z.coerce.number().positive().optional(),
    transactionDate: z.string().optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    bankAccountId: z.string().optional(),
    cashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().max(100).optional(),
    description: z.string().trim().min(3).max(500).optional(),
    notes: z.string().trim().max(1000).optional(),
    reason: z.string().trim().min(3, 'Reason for modification is required'),
});
export const reverseTransactionSchema = z.object({
    reason: z.string().trim().min(3, 'Reason for reversal is required'),
});
export const internalTransferSchema = z.object({
    transferType: z.enum(['Bank Transfer', 'Cash Deposit', 'Cash Withdrawal']),
    amountRupees: z.coerce.number().positive('Amount must be greater than zero'),
    transferDate: z.string().min(1),
    sourceBankAccountId: z.string().optional(),
    sourceCashAccountId: z.string().optional(),
    targetBankAccountId: z.string().optional(),
    targetCashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().max(100).optional(),
    description: z.string().trim().min(1, 'Description is required').max(500),
    notes: z.string().trim().max(1000).optional(),
    idempotencyKey: z.string().trim().max(120).optional(),
});
//# sourceMappingURL=transactionValidators.js.map