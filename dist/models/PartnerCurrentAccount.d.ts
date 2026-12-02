import mongoose, { Document } from 'mongoose';
export interface IPartnerCurrentAccount extends Document {
    _id: mongoose.Types.ObjectId;
    partnerId: mongoose.Types.ObjectId;
    accountCode: string;
    openingBalancePaise: number;
    temporaryFundsPaise: number;
    otherDepositsPaise: number;
    personalDrawingsPaise: number;
    otherWithdrawalsPaise: number;
    profitAllocatedPaise: number;
    lossAllocatedPaise: number;
    adjustmentsNetPaise: number;
    currentBalancePaise: number;
    lastTransactionAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const PartnerCurrentAccount: mongoose.Model<IPartnerCurrentAccount, {}, {}, {}, mongoose.Document<unknown, {}, IPartnerCurrentAccount, {}, {}> & IPartnerCurrentAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
