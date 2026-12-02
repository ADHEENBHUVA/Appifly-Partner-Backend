import mongoose, { Document, Schema } from 'mongoose';

export interface IApproval extends Document {
  _id: mongoose.Types.ObjectId;
  entityType: 'Transaction' | 'ProfitAllocation';
  entityId: mongoose.Types.ObjectId;
  actionType: string;
  partnerId?: mongoose.Types.ObjectId;
  amountPaise: number;
  summary: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const approvalSchema = new Schema<IApproval>(
  {
    entityType: { type: String, enum: ['Transaction', 'ProfitAllocation'], required: true, index: true },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    actionType: { type: String, required: true, trim: true },
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', index: true },
    amountPaise: { type: Number, required: true, min: 0 },
    summary: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true },
  },
  { timestamps: true, collection: 'approvals' },
);

export const Approval = mongoose.model<IApproval>('Approval', approvalSchema);
