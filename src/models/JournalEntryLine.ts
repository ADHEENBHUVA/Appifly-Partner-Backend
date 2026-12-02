import mongoose, { Document, Schema } from 'mongoose';

export type LedgerAccountType = 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense';

export interface IJournalEntryLine extends Document {
  _id: mongoose.Types.ObjectId;
  journalEntryId: mongoose.Types.ObjectId;
  transactionId?: mongoose.Types.ObjectId;
  lineNumber: number;
  accountCode: string;
  accountName: string;
  accountType: LedgerAccountType;
  partnerId?: mongoose.Types.ObjectId;
  bankAccountId?: mongoose.Types.ObjectId;
  cashAccountId?: mongoose.Types.ObjectId;
  debitPaise: number;
  creditPaise: number;
  narration?: string;
  entryDate: Date;
  financialYear: string;
  createdAt: Date;
  updatedAt: Date;
}

const journalEntryLineSchema = new Schema<IJournalEntryLine>(
  {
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
  },
  { timestamps: true, collection: 'journalEntryLines' },
);

journalEntryLineSchema.pre('validate', function (next) {
  if ((this.debitPaise === 0 && this.creditPaise === 0) || (this.debitPaise > 0 && this.creditPaise > 0)) {
    return next(new Error('JournalEntryLine must have either debitPaise > 0 OR creditPaise > 0, never both or zero'));
  }
  next();
});

journalEntryLineSchema.index({ partnerId: 1, entryDate: -1 });

export const JournalEntryLine = mongoose.model<IJournalEntryLine>('JournalEntryLine', journalEntryLineSchema);
