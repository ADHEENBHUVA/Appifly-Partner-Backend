import mongoose, { Schema } from 'mongoose';
export const TRANSACTION_TYPES = [
    'Deposit',
    'Withdrawal',
    'Capital Contribution',
    'Capital Withdrawal',
    'Partner Loan',
    'Loan Repayment',
    'Expense Reimbursement',
    'Profit Allocation',
    'Loss Allocation',
    'Bank Transfer',
    'Cash Deposit',
    'Cash Withdrawal',
    'Adjustment',
    'Reversal',
];
export const DEPOSIT_CATEGORIES = [
    'Initial Capital',
    'Additional Capital',
    'Partner Loan',
    'Temporary Funds',
    'Other Approved Deposits',
];
export const WITHDRAWAL_CATEGORIES = [
    'Personal Drawing',
    'Capital Withdrawal',
    'Loan Repayment',
    'Expense Reimbursement',
    'Other Approved Withdrawal',
];
export const PAYMENT_METHODS = ['Cash', 'Bank', 'UPI', 'Other'];
export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'reversed'];
const transactionSchema = new Schema({
    transactionNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    direction: {
        type: String,
        enum: ['inflow', 'outflow', 'transfer', 'allocation'],
        required: true,
        index: true,
    },
    type: { type: String, enum: TRANSACTION_TYPES, required: true, index: true },
    category: { type: String, trim: true, index: true },
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', index: true },
    amountPaise: { type: Number, required: true, min: 1 },
    transactionDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    bankAccountId: { type: Schema.Types.ObjectId, ref: 'CompanyBankAccount', index: true },
    cashAccountId: { type: Schema.Types.ObjectId, ref: 'CashAccount', index: true },
    targetBankAccountId: { type: Schema.Types.ObjectId, ref: 'CompanyBankAccount' },
    targetCashAccountId: { type: Schema.Types.ObjectId, ref: 'CashAccount' },
    referenceNumber: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    attachmentDocumentId: { type: Schema.Types.ObjectId, ref: 'DocumentRecord' },
    approvalStatus: { type: String, enum: APPROVAL_STATUSES, default: 'pending', index: true },
    requiresApproval: { type: Boolean, default: false },
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    profitAllocationId: { type: Schema.Types.ObjectId, ref: 'ProfitAllocation' },
    reconciled: { type: Boolean, default: false },
    reconciledAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    reversesTransactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    reversedByTransactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    reversalReason: { type: String, trim: true },
}, { timestamps: true, collection: 'transactions' });
transactionSchema.index({ partnerId: 1, transactionDate: -1 });
transactionSchema.index({ financialYear: 1, approvalStatus: 1, transactionDate: -1 });
transactionSchema.index({ referenceNumber: 1 }, {
    unique: true,
    partialFilterExpression: {
        referenceNumber: { $type: 'string', $gt: '' },
        approvalStatus: { $in: ['pending', 'approved'] },
    },
});
export const Transaction = mongoose.model('Transaction', transactionSchema);
//# sourceMappingURL=Transaction.js.map