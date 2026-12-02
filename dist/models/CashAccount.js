import mongoose, { Schema } from 'mongoose';
const cashAccountSchema = new Schema({
    accountCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    accountName: { type: String, required: true, default: 'Company Petty Cash', trim: true },
    custodianName: { type: String, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastReconciledDate: { type: Date },
    lastReconciledBalancePaise: { type: Number },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'cashAccounts' });
export const CashAccount = mongoose.model('CashAccount', cashAccountSchema);
//# sourceMappingURL=CashAccount.js.map