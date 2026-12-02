import mongoose, { Schema } from 'mongoose';
const clientAdvanceAllocationSchema = new Schema({
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'ClientPayment', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    allocatedAmountPaise: { type: Number, required: true, min: 1 },
    allocationDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'clientAdvanceAllocations' });
export const ClientAdvanceAllocation = mongoose.model('ClientAdvanceAllocation', clientAdvanceAllocationSchema);
//# sourceMappingURL=ClientAdvanceAllocation.js.map