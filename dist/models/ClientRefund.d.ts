import mongoose, { Document } from 'mongoose';
import { ClientPaymentMethod } from './ClientPayment.js';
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
export declare const ClientRefund: mongoose.Model<IClientRefund, {}, {}, {}, mongoose.Document<unknown, {}, IClientRefund, {}, {}> & IClientRefund & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
