import mongoose, { Document } from 'mongoose';
export declare const PROJECT_STATUSES: readonly ["Quotation", "Confirmed", "In Progress", "Completed", "On Hold", "Cancelled"];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export interface IProject extends Document {
    _id: mongoose.Types.ObjectId;
    projectCode: string;
    clientId: mongoose.Types.ObjectId;
    projectName: string;
    description?: string;
    category?: string;
    startDate: Date;
    endDate?: Date;
    contractAmountPaise: number;
    gstApplicable: boolean;
    gstPercentage: number;
    gstAmountPaise: number;
    totalProjectAmountPaise: number;
    receivedAmountPaise: number;
    refundedAmountPaise: number;
    outstandingAmountPaise: number;
    status: ProjectStatus;
    notes?: string;
    contractDocumentIds: mongoose.Types.ObjectId[];
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Project: mongoose.Model<IProject, {}, {}, {}, mongoose.Document<unknown, {}, IProject, {}, {}> & IProject & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
