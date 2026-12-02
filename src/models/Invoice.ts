import mongoose, { Document, Schema } from 'mongoose';

export const INVOICE_TYPES = [
  'GST Invoice',
  'Non-GST Invoice',
  'Proforma Invoice',
  'Credit Note',
  'Debit Note',
] as const;
export type InvoiceType = (typeof INVOICE_TYPES)[number];

export const GST_MODES = ['CGST_SGST', 'IGST', 'NONE'] as const;
export type GstMode = (typeof GST_MODES)[number];

export const INVOICE_PAYMENT_STATUSES = [
  'unpaid',
  'partially_paid',
  'paid',
  'overdue',
  'cancelled',
] as const;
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

const invoiceSchema = new Schema<IInvoice>(
  {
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
  },
  { timestamps: true, collection: 'invoices' },
);

invoiceSchema.index({ clientId: 1, paymentStatus: 1, dueDate: 1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
