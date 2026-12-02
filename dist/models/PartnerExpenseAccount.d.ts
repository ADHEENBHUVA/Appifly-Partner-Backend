import mongoose, { Document } from 'mongoose';
export interface IPartnerExpenseAccount extends Document {
    _id: mongoose.Types.ObjectId;
    partnerId: mongoose.Types.ObjectId;
    accountCode: string;
    totalClaimsApprovedPaise: number;
    totalReimbursedPaise: number;
    pendingReimbursementPaise: number;
    lastTransactionAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const PartnerExpenseAccount: mongoose.Model<IPartnerExpenseAccount, {}, {}, {}, mongoose.Document<unknown, {}, IPartnerExpenseAccount, {}, {}> & IPartnerExpenseAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
