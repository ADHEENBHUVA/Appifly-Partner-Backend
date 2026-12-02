import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerLoanAccount extends Document {
  _id: mongoose.Types.ObjectId;
  partnerId: mongoose.Types.ObjectId;
  accountCode: string; // e.g., LOAN-PTR-001
  totalLoansGivenPaise: number;
  totalLoanRepaidPaise: number;
  outstandingLoanPaise: number; // totalLoansGivenPaise - totalLoanRepaidPaise
  lastTransactionAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const partnerLoanAccountSchema = new Schema<IPartnerLoanAccount>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    totalLoansGivenPaise: { type: Number, required: true, default: 0 },
    totalLoanRepaidPaise: { type: Number, required: true, default: 0 },
    outstandingLoanPaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
  },
  { timestamps: true, collection: 'partnerLoanAccounts' },
);

export const PartnerLoanAccount = mongoose.model<IPartnerLoanAccount>(
  'PartnerLoanAccount',
  partnerLoanAccountSchema,
);
