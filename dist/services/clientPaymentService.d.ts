import mongoose, { ClientSession } from 'mongoose';
import { ClientPaymentCategory, ClientPaymentMethod } from '../models/ClientPayment.js';
import { ActorContext, RequestMeta } from './ledgerService.js';
export declare function recalculateProjectTotals(projectId: string | mongoose.Types.ObjectId, session?: ClientSession | null): Promise<(mongoose.Document<unknown, {}, import("../models/Project.js").IProject, {}, {}> & import("../models/Project.js").IProject & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}) | null>;
export declare function recordClientPayment(input: {
    clientId?: string;
    clientName?: string;
    companyName?: string;
    projectId?: string;
    invoiceId?: string;
    paymentDate: string | Date;
    amountPaise: number;
    paymentMethod: ClientPaymentMethod;
    bankAccountId?: string;
    cashAccountId?: string;
    referenceNumber?: string;
    chequeNumber?: string;
    chequeDate?: string;
    category: ClientPaymentCategory;
    invoiceReference?: string;
    gstDetails?: string;
    description: string;
    notes?: string;
    attachmentDocumentId?: string;
    idempotencyKey?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/ClientPayment.js").IClientPayment, {}, {}> & import("../models/ClientPayment.js").IClientPayment & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function clearChequePayment(paymentId: string, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/ClientPayment.js").IClientPayment, {}, {}> & import("../models/ClientPayment.js").IClientPayment & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function allocateClientAdvance(input: {
    paymentId: string;
    invoiceId?: string;
    projectId?: string;
    allocatedAmountPaise: number;
    allocationDate?: string;
    notes?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/ClientAdvanceAllocation.js").IClientAdvanceAllocation, {}, {}> & import("../models/ClientAdvanceAllocation.js").IClientAdvanceAllocation & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function createClientRefund(input: {
    originalPaymentId: string;
    refundDate: string | Date;
    amountPaise: number;
    reason: string;
    paymentMethod: ClientPaymentMethod;
    bankAccountId?: string;
    cashAccountId?: string;
    referenceNumber?: string;
    attachmentDocumentId?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/ClientRefund.js").IClientRefund, {}, {}> & import("../models/ClientRefund.js").IClientRefund & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function reverseClientPayment(paymentId: string, reason: string, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/ClientPayment.js").IClientPayment, {}, {}> & import("../models/ClientPayment.js").IClientPayment & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function getClientLedgerData(clientId: string, options?: {
    startDate?: string;
    endDate?: string;
}): Promise<{
    client: mongoose.FlattenMaps<import("../models/Client.js").IClient> & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    };
    summary: {
        openingReceivablePaise: number;
        invoicesRaisedPaise: number;
        paymentsReceivedPaise: number;
        creditNotesPaise: number;
        debitNotesPaise: number;
        refundsPaise: number;
        advanceBalancePaise: number;
        outstandingBalancePaise: number;
    };
    entries: {
        date: Date;
        refNumber: string;
        entryType: string;
        debitPaise: number;
        creditPaise: number;
        description: string;
    }[];
}>;
export declare function getOutstandingDashboardData(): Promise<{
    totals: {
        totalOutstandingPaise: number;
        currentDuePaise: number;
        overdueTotalPaise: number;
        overdueCount: number;
    };
    aging: {
        notDuePaise: number;
        days1to30Paise: number;
        days31to60Paise: number;
        days61to90Paise: number;
        over90DaysPaise: number;
    };
    invoices: Array<Record<string, unknown> & {
        invoiceNumber: string;
        dueDate: Date;
        totalAmountPaise: number;
        outstandingAmountPaise: number;
        daysOverdue: number;
        agingBucket: string;
    }>;
}>;
