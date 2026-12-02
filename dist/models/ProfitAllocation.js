import mongoose, { Schema } from 'mongoose';
const partnerShareLineSchema = new Schema({
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
    partnerName: { type: String, required: true },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    allocatedAmountPaise: { type: Number, required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
}, { _id: false });
const profitAllocationSchema = new Schema({
    allocationNumber: { type: String, required: true, unique: true, trim: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    allocationType: { type: String, enum: ['profit', 'loss'], required: true },
    allocationDate: { type: Date, required: true, index: true },
    totalAmountPaise: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    allowRatioDeviation: { type: Boolean, default: false },
    shares: { type: [partnerShareLineSchema], required: true },
    approvalStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'reversed'],
        default: 'pending',
        index: true,
    },
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
}, { timestamps: true, collection: 'profitAllocations' });
export const ProfitAllocation = mongoose.model('ProfitAllocation', profitAllocationSchema);
//# sourceMappingURL=ProfitAllocation.js.map