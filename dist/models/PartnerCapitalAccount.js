import mongoose, { Schema } from 'mongoose';
const partnerCapitalAccountSchema = new Schema({
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    initialCapitalPaise: { type: Number, required: true, default: 0 },
    additionalCapitalPaise: { type: Number, required: true, default: 0 },
    capitalWithdrawnPaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
}, { timestamps: true, collection: 'partnerCapitalAccounts' });
export const PartnerCapitalAccount = mongoose.model('PartnerCapitalAccount', partnerCapitalAccountSchema);
//# sourceMappingURL=PartnerCapitalAccount.js.map