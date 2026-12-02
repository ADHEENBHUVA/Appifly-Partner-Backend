import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerExpenseAccount extends Document {
  _id: mongoose.Types.ObjectId;
  partnerId: mongoose.Types.ObjectId;
  accountCode: string; // e.g., EXP-PTR-001
  totalClaimsApprovedPaise: number;
  totalReimbursedPaise: number;
  pendingReimbursementPaise: number;
  lastTransactionAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const partnerExpenseAccountSchema = new Schema<IPartnerExpenseAccount>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    totalClaimsApprovedPaise: { type: Number, required: true, default: 0 },
    totalReimbursedPaise: { type: Number, required: true, default: 0 },
    pendingReimbursementPaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
  },
  { timestamps: true, collection: 'partnerExpenseAccounts' },
);

export const PartnerExpenseAccount = mongoose.model<IPartnerExpenseAccount>(
  'PartnerExpenseAccount',
  partnerExpenseAccountSchema,
);
