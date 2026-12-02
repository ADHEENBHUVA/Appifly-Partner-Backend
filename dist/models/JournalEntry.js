import mongoose, { Schema } from 'mongoose';
const journalEntrySchema = new Schema({
    entryNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    entryDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', index: true },
    profitAllocationId: { type: Schema.Types.ObjectId, ref: 'ProfitAllocation', index: true },
    description: { type: String, required: true, trim: true },
    totalDebitPaise: { type: Number, required: true, min: 1 },
    totalCreditPaise: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['posted', 'reversed'], default: 'posted', index: true },
    reversesEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    reversedByEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'journalEntries' });
journalEntrySchema.pre('validate', function (next) {
    if (this.totalDebitPaise !== this.totalCreditPaise) {
        return next(new Error(`Unbalanced journal entry: totalDebitPaise (${this.totalDebitPaise}) !== totalCreditPaise (${this.totalCreditPaise})`));
    }
    next();
});
export const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);
//# sourceMappingURL=JournalEntry.js.map