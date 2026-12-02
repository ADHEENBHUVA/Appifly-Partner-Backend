import mongoose, { Document, Schema } from 'mongoose';

export const CLIENT_PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'UPI',
  'Cheque',
  'Other',
] as const;
export type ClientPaymentMethod = (typeof CLIENT_PAYMENT_METHODS)[number];

export const CLIENT_PAYMENT_CATEGORIES = ['Advance', 'Partial', 'Final'] as const;
export type ClientPaymentCategory = (typeof CLIENT_PAYMENT_CATEGORIES)[number];

export const CLIENT_PAYMENT_STATUSES = [
  'pending_clearance',
  'approved',
  'rejected',
  'reversed',
] as const;
export type ClientPaymentStatus = (typeof CLIENT_PAYMENT_STATUSES)[number];

export interface IClientPayment extends Document {
  _id: mongoose.Types.ObjectId;
  receiptNumber: string;
  idempotencyKey?: string;
  clientId?: mongoose.Types.ObjectId;
  clientName: string;
  companyName?: string;
  projectId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  paymentDate: Date;
  financialYear: string;
  amountPaise: number;
  refundedAmountPaise: number;
  allocatedAmountPaise: number;
  unallocatedAdvancePaise: number;
  isAdvance: boolean;
  paymentMethod: ClientPaymentMethod;
  bankAccountId?: mongoose.Types.ObjectId;
  cashAccountId?: mongoose.Types.ObjectId;
  referenceNumber?: string;
  chequeNumber?: string;
  chequeDate?: Date;
  clearedAt?: Date;
  category: ClientPaymentCategory;
  invoiceReference?: string;
  gstDetails?: string;
  description: string;
  notes?: string;
  attachmentDocumentId?: mongoose.Types.ObjectId;
  status: ClientPaymentStatus;
  journalEntryId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  reversedBy?: mongoose.Types.ObjectId;
  reversedAt?: Date;
  reversalReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const clientPaymentSchema = new Schema<IClientPayment>(
  {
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
  },
  { timestamps: true, collection: 'clientPayments' },
);

clientPaymentSchema.index(
  { referenceNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      referenceNumber: { $type: 'string', $gt: '' },
      status: { $in: ['pending_clearance', 'approved'] },
    },
  },
);

export const ClientPayment = mongoose.model<IClientPayment>('ClientPayment', clientPaymentSchema);
