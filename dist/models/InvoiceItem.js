import mongoose, { Schema } from 'mongoose';
const invoiceItemSchema = new Schema({
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    lineNumber: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    hsnSacCode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
}, { timestamps: true, collection: 'invoiceItems' });
export const InvoiceItem = mongoose.model('InvoiceItem', invoiceItemSchema);
//# sourceMappingURL=InvoiceItem.js.map