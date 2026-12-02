import mongoose, { Document } from 'mongoose';
export interface ICashAccount extends Document {
    _id: mongoose.Types.ObjectId;
    accountCode: string;
    accountName: string;
    custodianName?: string;
    openingBalancePaise: number;
    currentBalancePaise: number;
    lastReconciledDate?: Date;
    lastReconciledBalancePaise?: number;
    status: 'active' | 'inactive';
    notes?: string;
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const CashAccount: mongoose.Model<ICashAccount, {}, {}, {}, mongoose.Document<unknown, {}, ICashAccount, {}, {}> & ICashAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
