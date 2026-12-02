import mongoose from 'mongoose';
import { ActorContext, RequestMeta } from './ledgerService.js';
export declare function updatePartnerProfitPercentages(updates: Array<{
    partnerId: string;
    percentage: number;
}>, allowDeviation: boolean, actor: ActorContext, meta?: RequestMeta): Promise<{
    partnerId: mongoose.Types.ObjectId;
    name: string;
    prev: number;
    next: number;
}[]>;
export declare function createAndPostProfitLossAllocation(input: {
    allocationType: 'profit' | 'loss';
    totalAmountPaise: number;
    allocationDate: string | Date;
    financialYear?: string;
    description: string;
    notes?: string;
    customShares?: Array<{
        partnerId: string;
        percentage: number;
    }>;
    autoApprove: boolean;
}, actor: ActorContext & {
    canApprove: boolean;
}, meta?: RequestMeta): Promise<(mongoose.Document<unknown, {}, import("../models/ProfitAllocation.js").IProfitAllocation, {}, {}> & import("../models/ProfitAllocation.js").IProfitAllocation & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}) | null>;
export declare function postProfitAllocationToLedgers(allocationId: string, actor: ActorContext, existingSession?: mongoose.ClientSession | null): Promise<mongoose.Document<unknown, {}, import("../models/ProfitAllocation.js").IProfitAllocation, {}, {}> & import("../models/ProfitAllocation.js").IProfitAllocation & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
