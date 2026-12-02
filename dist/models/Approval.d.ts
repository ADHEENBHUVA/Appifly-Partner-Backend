import mongoose, { Document } from 'mongoose';
export interface IApproval extends Document {
    _id: mongoose.Types.ObjectId;
    entityType: 'Transaction' | 'ProfitAllocation';
    entityId: mongoose.Types.ObjectId;
    actionType: string;
    partnerId?: mongoose.Types.ObjectId;
    amountPaise: number;
    summary: string;
    status: 'pending' | 'approved' | 'rejected';
    requestedBy: mongoose.Types.ObjectId;
    reviewedBy?: mongoose.Types.ObjectId;
    reviewedAt?: Date;
    reviewNotes?: string;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Approval: mongoose.Model<IApproval, {}, {}, {}, mongoose.Document<unknown, {}, IApproval, {}, {}> & IApproval & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
