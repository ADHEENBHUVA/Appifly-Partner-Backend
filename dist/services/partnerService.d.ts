import mongoose, { ClientSession } from 'mongoose';
import { IPartner } from '../models/Partner.js';
export declare function initializePartnerAccounts(partner: IPartner, session?: ClientSession | null): Promise<void>;
export declare function createPartnerRecord(input: {
    name: string;
    profilePhotoUrl?: string;
    mobile: string;
    email: string;
    address?: string;
    joiningDate: string;
    initialCapitalRupees: number;
    partnershipPercentage: number;
    bankDetails?: IPartner['bankDetails'];
    panNumber?: string;
    status?: 'active' | 'inactive' | 'exited';
    notes?: string;
}, actor: {
    _id: mongoose.Types.ObjectId;
    name: string;
    role: string;
}, meta?: {
    ip?: string;
    userAgent?: string;
}): Promise<mongoose.Document<unknown, {}, IPartner, {}, {}> & IPartner & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function getPartnerWithAccounts(partnerId: string): Promise<Record<string, unknown>>;
