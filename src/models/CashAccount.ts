import mongoose, { Document, Schema } from 'mongoose';

export interface ICashAccount extends Document {
  _id: mongoose.Types.ObjectId;
  accountCode: string; // e.g. CASH-001
  accountName: string;
  custodianName?: string;
  openingBalancePaise: number;
  currentBalancePaise: number;
  lastReconciledDate?: Date;
  lastReconciledBalancePaise?: number;
  status: 'active' | 'inactive';
  notes?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const cashAccountSchema = new Schema<ICashAccount>(
  {
    accountCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    accountName: { type: String, required: true, default: 'Company Petty Cash', trim: true },
    custodianName: { type: String, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastReconciledDate: { type: Date },
    lastReconciledBalancePaise: { type: Number },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'cashAccounts' },
);

export const CashAccount = mongoose.model<ICashAccount>('CashAccount', cashAccountSchema);
