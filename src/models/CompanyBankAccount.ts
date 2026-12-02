import mongoose, { Document, Schema } from 'mongoose';

export interface ICompanyBankAccount extends Document {
  _id: mongoose.Types.ObjectId;
  accountCode: string; // e.g. BANK-001
  accountName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch?: string;
  accountType: 'Current' | 'Savings' | 'Overdraft';
  openingBalancePaise: number;
  currentBalancePaise: number;
  lastReconciledDate?: Date;
  lastReconciledBalancePaise?: number;
  isPrimary: boolean;
  status: 'active' | 'inactive' | 'closed';
  notes?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const companyBankAccountSchema = new Schema<ICompanyBankAccount>(
  {
    accountCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    accountName: { type: String, required: true, trim: true },
    bankName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, unique: true, trim: true },
    ifscCode: { type: String, required: true, trim: true, uppercase: true },
    branch: { type: String, trim: true },
    accountType: { type: String, enum: ['Current', 'Savings', 'Overdraft'], default: 'Current' },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastReconciledDate: { type: Date },
    lastReconciledBalancePaise: { type: Number },
    isPrimary: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive', 'closed'], default: 'active', index: true },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'companyBankAccounts' },
);

export const CompanyBankAccount = mongoose.model<ICompanyBankAccount>(
  'CompanyBankAccount',
  companyBankAccountSchema,
);
