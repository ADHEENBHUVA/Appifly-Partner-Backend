import mongoose, { Document } from 'mongoose';
export interface IDebitNote extends Document {
    _id: mongoose.Types.ObjectId;
    noteNumber: string;
    clientId: mongoose.Types.ObjectId;
    projectId?: mongoose.Types.ObjectId;
    invoiceId?: mongoose.Types.ObjectId;
    noteDate: Date;
    financialYear: string;
    amountPaise: number;
    reason: string;
    status: 'active' | 'cancelled';
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const DebitNote: mongoose.Model<IDebitNote, {}, {}, {}, mongoose.Document<unknown, {}, IDebitNote, {}, {}> & IDebitNote & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
