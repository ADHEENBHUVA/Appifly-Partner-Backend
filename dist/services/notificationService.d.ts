import mongoose, { ClientSession } from 'mongoose';
import { UserRole } from '../config/permissions.js';
import { NotificationType } from '../models/Notification.js';
export interface NotifyInput {
    type: NotificationType;
    title: string;
    message: string;
    entityType?: string;
    entityId?: mongoose.Types.ObjectId | string;
    roles?: UserRole[];
    userIds?: Array<mongoose.Types.ObjectId | string>;
    excludeUserId?: mongoose.Types.ObjectId | string;
    session?: ClientSession | null;
}
export declare function notifyUsers(input: NotifyInput): Promise<void>;
export declare function sendPartnerWithdrawalEmail(params: {
    partnerEmail: string;
    partnerName: string;
    amountFormatted: string;
    transactionNumber: string;
    category: string;
    paymentMethod: string;
    transactionDate: Date;
    description: string;
}): Promise<boolean>;
