import mongoose, { Schema } from 'mongoose';
const partnerExpenseAccountSchema = new Schema({
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    totalClaimsApprovedPaise: { type: Number, required: true, default: 0 },
    totalReimbursedPaise: { type: Number, required: true, default: 0 },
    pendingReimbursementPaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
}, { timestamps: true, collection: 'partnerExpenseAccounts' });
export const PartnerExpenseAccount = mongoose.model('PartnerExpenseAccount', partnerExpenseAccountSchema);
//# sourceMappingURL=PartnerExpenseAccount.js.map