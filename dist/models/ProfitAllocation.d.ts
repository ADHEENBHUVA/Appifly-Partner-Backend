import mongoose, { Document } from 'mongoose';
export interface IPartnerShareLine {
    partnerId: mongoose.Types.ObjectId;
    partnerName: string;
    percentage: number;
    allocatedAmountPaise: number;
    transactionId?: mongoose.Types.ObjectId;
}
export interface IProfitAllocation extends Document {
    _id: mongoose.Types.ObjectId;
    allocationNumber: string;
    financialYear: string;
    allocationType: 'profit' | 'loss';
    allocationDate: Date;
    totalAmountPaise: number;
    description: string;
    notes?: string;
    allowRatioDeviation: boolean;
    shares: IPartnerShareLine[];
    approvalStatus: 'pending' | 'approved' | 'rejected' | 'reversed';
    journalEntryId?: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
    rejectedBy?: mongoose.Types.ObjectId;
    rejectedAt?: Date;
    rejectionReason?: string;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ProfitAllocation: mongoose.Model<IProfitAllocation, {}, {}, {}, mongoose.Document<unknown, {}, IProfitAllocation, {}, {}> & IProfitAllocation & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
