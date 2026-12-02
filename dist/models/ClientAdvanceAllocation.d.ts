import mongoose, { Document } from 'mongoose';
export interface IClientAdvanceAllocation extends Document {
    _id: mongoose.Types.ObjectId;
    clientId: mongoose.Types.ObjectId;
    paymentId: mongoose.Types.ObjectId;
    projectId?: mongoose.Types.ObjectId;
    invoiceId?: mongoose.Types.ObjectId;
    allocatedAmountPaise: number;
    allocationDate: Date;
    notes?: string;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ClientAdvanceAllocation: mongoose.Model<IClientAdvanceAllocation, {}, {}, {}, mongoose.Document<unknown, {}, IClientAdvanceAllocation, {}, {}> & IClientAdvanceAllocation & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
