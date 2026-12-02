import mongoose, { Schema } from 'mongoose';
const financialYearSchema = new Schema({
    label: { type: String, required: true, unique: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['open', 'closing', 'closed'], default: 'open', index: true },
    isCurrent: { type: Boolean, default: false, index: true },
    closedAt: { type: Date },
    closedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
}, { timestamps: true, collection: 'financialYears' });
export const FinancialYear = mongoose.model('FinancialYear', financialYearSchema);
//# sourceMappingURL=FinancialYear.js.map