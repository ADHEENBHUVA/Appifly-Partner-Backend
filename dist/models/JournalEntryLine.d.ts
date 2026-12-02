import mongoose, { Document } from 'mongoose';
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
export declare const JournalEntryLine: mongoose.Model<IJournalEntryLine, {}, {}, {}, mongoose.Document<unknown, {}, IJournalEntryLine, {}, {}> & IJournalEntryLine & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
