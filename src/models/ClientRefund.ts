import mongoose, { Document, Schema } from 'mongoose';
import { CLIENT_PAYMENT_METHODS, ClientPaymentMethod } from './ClientPayment.js';

export interface IClientRefund extends Document {
  _id: mongoose.Types.ObjectId;
  refundNumber: string;
  clientId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  originalPaymentId: mongoose.Types.ObjectId;
  refundDate: Date;
  financialYear: string;
  amountPaise: number;
  reason: string;
  paymentMethod: ClientPaymentMethod;
  bankAccountId?: mongoose.Types.ObjectId;
  cashAccountId?: mongoose.Types.ObjectId;
  referenceNumber?: string;
  attachmentDocumentId?: mongoose.Types.ObjectId;
  status: 'pending' | 'approved' | 'rejected';
  journalEntryId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const clientRefundSchema = new Schema<IClientRefund>(
  {
    refundNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    originalPaymentId: {
      type: Schema.Types.ObjectId,
      ref: 'ClientPayment',
      required: true,
      index: true,
    },
    refundDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true },
    paymentMethod: { type: String, enum: CLIENT_PAYMENT_METHODS, required: true },
    bankAccountId: { type: Schema.Types.ObjectId, ref: 'CompanyBankAccount' },
    cashAccountId: { type: Schema.Types.ObjectId, ref: 'CashAccount' },
    referenceNumber: { type: String, trim: true },
    attachmentDocumentId: { type: Schema.Types.ObjectId, ref: 'DocumentRecord' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved', index: true },
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
  },
  { timestamps: true, collection: 'clientRefunds' },
);

export const ClientRefund = mongoose.model<IClientRefund>('ClientRefund', clientRefundSchema);
