import mongoose, { Document, Schema } from 'mongoose';

export interface IClientAdvanceAllocation extends Document {
  _id: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  paymentId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  allocatedAmountPaise: number;
  allocationDate: Date;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientAdvanceAllocationSchema = new Schema<IClientAdvanceAllocation>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'ClientPayment', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    allocatedAmountPaise: { type: Number, required: true, min: 1 },
    allocationDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'clientAdvanceAllocations' },
);

export const ClientAdvanceAllocation = mongoose.model<IClientAdvanceAllocation>(
  'ClientAdvanceAllocation',
  clientAdvanceAllocationSchema,
);
