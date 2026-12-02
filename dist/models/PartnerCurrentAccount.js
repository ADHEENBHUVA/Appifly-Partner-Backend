import mongoose, { Schema } from 'mongoose';
const partnerCurrentAccountSchema = new Schema({
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    temporaryFundsPaise: { type: Number, required: true, default: 0 },
    otherDepositsPaise: { type: Number, required: true, default: 0 },
    personalDrawingsPaise: { type: Number, required: true, default: 0 },
    otherWithdrawalsPaise: { type: Number, required: true, default: 0 },
    profitAllocatedPaise: { type: Number, required: true, default: 0 },
    lossAllocatedPaise: { type: Number, required: true, default: 0 },
    adjustmentsNetPaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
}, { timestamps: true, collection: 'partnerCurrentAccounts' });
export const PartnerCurrentAccount = mongoose.model('PartnerCurrentAccount', partnerCurrentAccountSchema);
//# sourceMappingURL=PartnerCurrentAccount.js.map