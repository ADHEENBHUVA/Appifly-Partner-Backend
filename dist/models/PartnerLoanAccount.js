import mongoose, { Schema } from 'mongoose';
const partnerLoanAccountSchema = new Schema({
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    totalLoansGivenPaise: { type: Number, required: true, default: 0 },
    totalLoanRepaidPaise: { type: Number, required: true, default: 0 },
    outstandingLoanPaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
}, { timestamps: true, collection: 'partnerLoanAccounts' });
export const PartnerLoanAccount = mongoose.model('PartnerLoanAccount', partnerLoanAccountSchema);
//# sourceMappingURL=PartnerLoanAccount.js.map