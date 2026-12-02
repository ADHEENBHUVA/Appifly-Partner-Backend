import mongoose, { Schema } from 'mongoose';
export const CLIENT_PAYMENT_METHODS = [
    'Cash',
    'Bank Transfer',
    'UPI',
    'Cheque',
    'Other',
];
export const CLIENT_PAYMENT_CATEGORIES = ['Advance', 'Partial', 'Final'];
export const CLIENT_PAYMENT_STATUSES = [
    'pending_clearance',
    'approved',
    'rejected',
    'reversed',
];
const clientPaymentSchema = new Schema({
    receiptNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', index: true },
    clientName: { type: String, required: true, trim: true, index: true },
    companyName: { type: String, trim: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    paymentDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    amountPaise: { type: Number, required: true, min: 1 },
    refundedAmountPaise: { type: Number, default: 0, min: 0 },
    allocatedAmountPaise: { type: Number, default: 0, min: 0 },
    unallocatedAdvancePaise: { type: Number, default: 0, min: 0 },
    isAdvance: { type: Boolean, default: false, index: true },
    paymentMethod: { type: String, enum: CLIENT_PAYMENT_METHODS, required: true },
    bankAccountId: { type: Schema.Types.ObjectId, ref: 'CompanyBankAccount', index: true },
    cashAccountId: { type: Schema.Types.ObjectId, ref: 'CashAccount', index: true },
    referenceNumber: { type: String, trim: true },
    chequeNumber: { type: String, trim: true },
    chequeDate: { type: Date },
    clearedAt: { type: Date },
    category: { type: String, enum: CLIENT_PAYMENT_CATEGORIES, required: true },
    invoiceReference: { type: String, trim: true },
    gstDetails: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    attachmentDocumentId: { type: Schema.Types.ObjectId, ref: 'DocumentRecord' },
    status: {
        type: String,
        enum: CLIENT_PAYMENT_STATUSES,
        default: 'approved',
        index: true,
    },
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    reversedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reversedAt: { type: Date },
    reversalReason: { type: String, trim: true },
}, { timestamps: true, collection: 'clientPayments' });
clientPaymentSchema.index({ referenceNumber: 1 }, {
    unique: true,
    partialFilterExpression: {
        referenceNumber: { $type: 'string', $gt: '' },
        status: { $in: ['pending_clearance', 'approved'] },
    },
});
export const ClientPayment = mongoose.model('ClientPayment', clientPaymentSchema);
//# sourceMappingURL=ClientPayment.js.map