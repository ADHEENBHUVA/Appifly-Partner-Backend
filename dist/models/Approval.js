import mongoose, { Schema } from 'mongoose';
const approvalSchema = new Schema({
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
}, { timestamps: true, collection: 'approvals' });
export const Approval = mongoose.model('Approval', approvalSchema);
//# sourceMappingURL=Approval.js.map