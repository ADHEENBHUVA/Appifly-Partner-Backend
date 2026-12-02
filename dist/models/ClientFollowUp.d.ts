import mongoose, { Document } from 'mongoose';
export interface IClientFollowUp extends Document {
    _id: mongoose.Types.ObjectId;
    clientId: mongoose.Types.ObjectId;
    projectId?: mongoose.Types.ObjectId;
    invoiceId?: mongoose.Types.ObjectId;
    followUpDate: Date;
    commitmentDate?: Date;
    channel: 'Phone' | 'Email' | 'WhatsApp' | 'Meeting' | 'Other';
    status: 'pending' | 'promised' | 'completed' | 'escalated';
    notes: string;
    reminderSent: boolean;
    reminderSentAt?: Date;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ClientFollowUp: mongoose.Model<IClientFollowUp, {}, {}, {}, mongoose.Document<unknown, {}, IClientFollowUp, {}, {}> & IClientFollowUp & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
