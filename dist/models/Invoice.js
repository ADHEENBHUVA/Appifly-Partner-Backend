import mongoose, { Schema } from 'mongoose';
export const INVOICE_TYPES = [
    'GST Invoice',
    'Non-GST Invoice',
    'Proforma Invoice',
    'Credit Note',
    'Debit Note',
];
export const GST_MODES = ['CGST_SGST', 'IGST', 'NONE'];
export const INVOICE_PAYMENT_STATUSES = [
    'unpaid',
    'partially_paid',
    'paid',
    'overdue',
    'cancelled',
];
const invoiceSchema = new Schema({
    invoiceNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    invoicePrefix: { type: String, default: 'INV', trim: true, uppercase: true },
    invoiceType: { type: String, enum: INVOICE_TYPES, required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceDate: { type: Date, required: true, index: true },
    dueDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    subtotalPaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    taxableAmountPaise: { type: Number, required: true, min: 0 },
    gstType: { type: String, enum: GST_MODES, default: 'CGST_SGST' },
    gstPercentage: { type: Number, default: 0, min: 0, max: 100 },
    cgstPaise: { type: Number, default: 0, min: 0 },
    sgstPaise: { type: Number, default: 0, min: 0 },
    igstPaise: { type: Number, default: 0, min: 0 },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    refundedAmountPaise: { type: Number, default: 0, min: 0 },
    outstandingAmountPaise: { type: Number, required: true, default: 0 },
    paymentStatus: {
        type: String,
        enum: INVOICE_PAYMENT_STATUSES,
        default: 'unpaid',
        index: true,
    },
    notes: { type: String, trim: true },
    termsAndConditions: { type: String, trim: true },
    digitalPaymentDetails: { type: String, trim: true },
    cancelledAt: { type: Date },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancellationReason: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'invoices' });
invoiceSchema.index({ clientId: 1, paymentStatus: 1, dueDate: 1 });
export const Invoice = mongoose.model('Invoice', invoiceSchema);
//# sourceMappingURL=Invoice.js.map