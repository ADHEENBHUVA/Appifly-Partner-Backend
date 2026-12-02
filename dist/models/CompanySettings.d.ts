import mongoose, { Document } from 'mongoose';
export interface ICompanySettings extends Document {
    _id: mongoose.Types.ObjectId;
    companyName: string;
    legalName: string;
    registrationNumber?: string;
    panNumber?: string;
    gstNumber?: string;
    address?: string;
    currency: string;
    currencySymbol: string;
    financialYearStartMonth: number;
    accountingPolicy: {
        requireWithdrawalApproval: boolean;
        withdrawalApprovalThresholdPaise: number;
        requireDepositApproval: boolean;
        allowNegativeCashOrBank: boolean;
        allowNegativePartnerCapital: boolean;
        allowProfitRatioDeviation: boolean;
        profitSharingBasis: 'partnership_percentage' | 'custom_allocation';
        interestOnCapitalPercent: number;
        interestOnLoanPercent: number;
    };
    emailNotificationsEnabled: boolean;
    updatedBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const CompanySettings: mongoose.Model<ICompanySettings, {}, {}, {}, mongoose.Document<unknown, {}, ICompanySettings, {}, {}> & ICompanySettings & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
