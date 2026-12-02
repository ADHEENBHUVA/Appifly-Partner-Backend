import mongoose, { Schema } from 'mongoose';
const journalEntryLineSchema = new Schema({
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', required: true, index: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', index: true },
    lineNumber: { type: Number, required: true, min: 1 },
    accountCode: { type: String, required: true, trim: true, index: true },
    accountName: { type: String, required: true, trim: true },
    accountType: { type: String, enum: ['Asset', 'Liability', 'Equity', 'Income', 'Expense'], required: true },
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', index: true },
    bankAccountId: { type: Schema.Types.ObjectId, ref: 'CompanyBankAccount' },
    cashAccountId: { type: Schema.Types.ObjectId, ref: 'CashAccount' },
    debitPaise: { type: Number, required: true, min: 0, default: 0 },
    creditPaise: { type: Number, required: true, min: 0, default: 0 },
    narration: { type: String, trim: true },
    entryDate: { type: Date, required: true, index: true },
    financialYear: { type: String, required: true, trim: true, index: true },
}, { timestamps: true, collection: 'journalEntryLines' });
journalEntryLineSchema.pre('validate', function (next) {
    if ((this.debitPaise === 0 && this.creditPaise === 0) || (this.debitPaise > 0 && this.creditPaise > 0)) {
        return next(new Error('JournalEntryLine must have either debitPaise > 0 OR creditPaise > 0, never both or zero'));
    }
    next();
});
journalEntryLineSchema.index({ partnerId: 1, entryDate: -1 });
export const JournalEntryLine = mongoose.model('JournalEntryLine', journalEntryLineSchema);
//# sourceMappingURL=JournalEntryLine.js.map