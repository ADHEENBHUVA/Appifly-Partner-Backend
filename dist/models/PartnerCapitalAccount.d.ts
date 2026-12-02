import mongoose, { Document } from 'mongoose';
export interface IPartnerCapitalAccount extends Document {
    _id: mongoose.Types.ObjectId;
    partnerId: mongoose.Types.ObjectId;
    accountCode: string;
    openingBalancePaise: number;
    initialCapitalPaise: number;
    additionalCapitalPaise: number;
    capitalWithdrawnPaise: number;
    currentBalancePaise: number;
    lastTransactionAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const PartnerCapitalAccount: mongoose.Model<IPartnerCapitalAccount, {}, {}, {}, mongoose.Document<unknown, {}, IPartnerCapitalAccount, {}, {}> & IPartnerCapitalAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
