import mongoose, { Schema } from 'mongoose';
const companySettingsSchema = new Schema({
    companyName: { type: String, required: true, default: 'Apex Partners & Co.' },
    legalName: { type: String, required: true, default: 'Apex Partners & Co. LLP' },
    registrationNumber: { type: String, trim: true },
    panNumber: { type: String, trim: true },
    gstNumber: { type: String, trim: true },
    address: { type: String, trim: true },
    currency: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' },
    financialYearStartMonth: { type: Number, min: 1, max: 12, default: 4 },
    accountingPolicy: {
        requireWithdrawalApproval: { type: Boolean, default: true },
        withdrawalApprovalThresholdPaise: { type: Number, default: 0 },
        requireDepositApproval: { type: Boolean, default: false },
        allowNegativeCashOrBank: { type: Boolean, default: false },
        allowNegativePartnerCapital: { type: Boolean, default: false },
        allowProfitRatioDeviation: { type: Boolean, default: false },
        profitSharingBasis: {
            type: String,
            enum: ['partnership_percentage', 'custom_allocation'],
            default: 'partnership_percentage',
        },
        interestOnCapitalPercent: { type: Number, default: 0 },
        interestOnLoanPercent: { type: Number, default: 0 },
    },
    emailNotificationsEnabled: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'companySettings' });
export const CompanySettings = mongoose.model('CompanySettings', companySettingsSchema);
//# sourceMappingURL=CompanySettings.js.map