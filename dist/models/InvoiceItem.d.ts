import mongoose, { Document } from 'mongoose';
export interface IInvoiceItem extends Document {
    _id: mongoose.Types.ObjectId;
    invoiceId: mongoose.Types.ObjectId;
    lineNumber: number;
    description: string;
    hsnSacCode?: string;
    quantity: number;
    unitPricePaise: number;
    amountPaise: number;
    createdAt: Date;
    updatedAt: Date;
}
export declare const InvoiceItem: mongoose.Model<IInvoiceItem, {}, {}, {}, mongoose.Document<unknown, {}, IInvoiceItem, {}, {}> & IInvoiceItem & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
