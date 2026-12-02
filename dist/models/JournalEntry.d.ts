import mongoose, { Document } from 'mongoose';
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
export declare const JournalEntry: mongoose.Model<IJournalEntry, {}, {}, {}, mongoose.Document<unknown, {}, IJournalEntry, {}, {}> & IJournalEntry & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
