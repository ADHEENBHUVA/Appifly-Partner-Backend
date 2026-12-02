import mongoose, { Document } from 'mongoose';
export interface IPartnerLoanAccount extends Document {
    _id: mongoose.Types.ObjectId;
    partnerId: mongoose.Types.ObjectId;
    accountCode: string;
    totalLoansGivenPaise: number;
    totalLoanRepaidPaise: number;
    outstandingLoanPaise: number;
    lastTransactionAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const PartnerLoanAccount: mongoose.Model<IPartnerLoanAccount, {}, {}, {}, mongoose.Document<unknown, {}, IPartnerLoanAccount, {}, {}> & IPartnerLoanAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
