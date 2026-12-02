import mongoose, { Document } from 'mongoose';
export interface ICreditNote extends Document {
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
export declare const CreditNote: mongoose.Model<ICreditNote, {}, {}, {}, mongoose.Document<unknown, {}, ICreditNote, {}, {}> & ICreditNote & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
