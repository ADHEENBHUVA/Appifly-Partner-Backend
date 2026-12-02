import mongoose, { Document } from 'mongoose';
export interface IFinancialYear extends Document {
    _id: mongoose.Types.ObjectId;
    label: string;
    startDate: Date;
    endDate: Date;
    status: 'open' | 'closing' | 'closed';
    isCurrent: boolean;
    closedAt?: Date;
    closedBy?: mongoose.Types.ObjectId;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}
export declare const FinancialYear: mongoose.Model<IFinancialYear, {}, {}, {}, mongoose.Document<unknown, {}, IFinancialYear, {}, {}> & IFinancialYear & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
