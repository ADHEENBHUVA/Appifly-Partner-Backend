import mongoose, { Document } from 'mongoose';
export type NotificationType = 'deposit_recorded' | 'withdrawal_requested' | 'withdrawal_approved' | 'withdrawal_rejected' | 'transaction_edited' | 'transaction_reversed' | 'document_uploaded' | 'report_generated' | 'financial_year_closing' | 'profit_allocated';
export interface INotification extends Document {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    entityType?: string;
    entityId?: mongoose.Types.ObjectId;
    isRead: boolean;
    readAt?: Date;
    emailSent: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Notification: mongoose.Model<INotification, {}, {}, {}, mongoose.Document<unknown, {}, INotification, {}, {}> & INotification & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
