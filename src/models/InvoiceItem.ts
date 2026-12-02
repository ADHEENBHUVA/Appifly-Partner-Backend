import mongoose, { Document, Schema } from 'mongoose';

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

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    lineNumber: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    hsnSacCode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, collection: 'invoiceItems' },
);

export const InvoiceItem = mongoose.model<IInvoiceItem>('InvoiceItem', invoiceItemSchema);
