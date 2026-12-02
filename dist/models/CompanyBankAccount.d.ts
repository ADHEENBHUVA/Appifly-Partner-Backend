import mongoose, { Document } from 'mongoose';
export interface ICompanyBankAccount extends Document {
    _id: mongoose.Types.ObjectId;
    accountCode: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    branch?: string;
    accountType: 'Current' | 'Savings' | 'Overdraft';
    openingBalancePaise: number;
    currentBalancePaise: number;
    lastReconciledDate?: Date;
    lastReconciledBalancePaise?: number;
    isPrimary: boolean;
    status: 'active' | 'inactive' | 'closed';
    notes?: string;
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const CompanyBankAccount: mongoose.Model<ICompanyBankAccount, {}, {}, {}, mongoose.Document<unknown, {}, ICompanyBankAccount, {}, {}> & ICompanyBankAccount & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
