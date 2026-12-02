import mongoose, { Document, Schema } from 'mongoose';

export interface IJournalEntry extends Document {
  _id: mongoose.Types.ObjectId;
  entryNumber: string;
  entryDate: Date;
  financialYear: string;
  transactionId?: mongoose.Types.ObjectId;
  profitAllocationId?: mongoose.Types.ObjectId;
  description: string;
  totalDebitPaise: number;
  totalCreditPaise: number;
  status: 'posted' | 'reversed';
  reversesEntryId?: mongoose.Types.ObjectId;
  reversedByEntryId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const journalEntrySchema = new Schema<IJournalEntry>(
  {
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
  },
  { timestamps: true, collection: 'journalEntries' },
);

journalEntrySchema.pre('validate', function (next) {
  if (this.totalDebitPaise !== this.totalCreditPaise) {
    return next(
      new Error(
        `Unbalanced journal entry: totalDebitPaise (${this.totalDebitPaise}) !== totalCreditPaise (${this.totalCreditPaise})`,
      ),
    );
  }
  next();
});

export const JournalEntry = mongoose.model<IJournalEntry>('JournalEntry', journalEntrySchema);
