import mongoose, { Document } from 'mongoose';
export interface IPartnerBankDetails {
    accountHolderName?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    branch?: string;
    upiId?: string;
}
export interface IPartner extends Document {
    _id: mongoose.Types.ObjectId;
    partnerCode: string;
    name: string;
    profilePhotoUrl?: string;
    mobile: string;
    email: string;
    address?: string;
    joiningDate: Date;
    initialCapitalPaise: number;
    partnershipPercentage: number;
    bankDetails?: IPartnerBankDetails;
    panNumber?: string;
    status: 'active' | 'inactive' | 'exited';
    notes?: string;
    isDeleted: boolean;
    deletedAt?: Date;
    deletedBy?: mongoose.Types.ObjectId;
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Partner: mongoose.Model<IPartner, {}, {}, {}, mongoose.Document<unknown, {}, IPartner, {}, {}> & IPartner & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
