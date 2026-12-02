import mongoose, { Document } from 'mongoose';
export declare const INVOICE_TYPES: readonly ["GST Invoice", "Non-GST Invoice", "Proforma Invoice", "Credit Note", "Debit Note"];
export type InvoiceType = (typeof INVOICE_TYPES)[number];
export declare const GST_MODES: readonly ["CGST_SGST", "IGST", "NONE"];
export type GstMode = (typeof GST_MODES)[number];
export declare const INVOICE_PAYMENT_STATUSES: readonly ["unpaid", "partially_paid", "paid", "overdue", "cancelled"];
export type InvoicePaymentStatus = (typeof INVOICE_PAYMENT_STATUSES)[number];
export interface IInvoice extends Document {
    _id: mongoose.Types.ObjectId;
    invoiceNumber: string;
    invoicePrefix: string;
    invoiceType: InvoiceType;
    clientId: mongoose.Types.ObjectId;
    projectId?: mongoose.Types.ObjectId;
    invoiceDate: Date;
    dueDate: Date;
    financialYear: string;
    subtotalPaise: number;
    discountPaise: number;
    taxableAmountPaise: number;
    gstType: GstMode;
    gstPercentage: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalAmountPaise: number;
    paidAmountPaise: number;
    refundedAmountPaise: number;
    outstandingAmountPaise: number;
    paymentStatus: InvoicePaymentStatus;
    notes?: string;
    termsAndConditions?: string;
    digitalPaymentDetails?: string;
    cancelledAt?: Date;
    cancelledBy?: mongoose.Types.ObjectId;
    cancellationReason?: string;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Invoice: mongoose.Model<IInvoice, {}, {}, {}, mongoose.Document<unknown, {}, IInvoice, {}, {}> & IInvoice & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
