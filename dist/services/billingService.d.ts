import mongoose from 'mongoose';
import { GstMode, InvoiceType } from '../models/Invoice.js';
import { ActorContext, RequestMeta } from './ledgerService.js';
export interface InvoiceLineInput {
    description: string;
    hsnSacCode?: string;
    quantity: number;
    unitPricePaise: number;
}
export declare function createInvoiceRecord(input: {
    invoiceNumber?: string;
    invoicePrefix?: string;
    invoiceType: InvoiceType;
    clientId: string;
    projectId?: string;
    invoiceDate: string | Date;
    dueDate: string | Date;
    discountPaise?: number;
    gstType: GstMode;
    gstPercentage: number;
    items: InvoiceLineInput[];
    notes?: string;
    termsAndConditions?: string;
    digitalPaymentDetails?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/Invoice.js").IInvoice, {}, {}> & import("../models/Invoice.js").IInvoice & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function cancelInvoiceRecord(invoiceId: string, reason: string, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, import("../models/Invoice.js").IInvoice, {}, {}> & import("../models/Invoice.js").IInvoice & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function renderInvoicePdf(invoiceId: string): Promise<Buffer>;
