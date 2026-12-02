import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerCurrentAccount extends Document {
  _id: mongoose.Types.ObjectId;
  partnerId: mongoose.Types.ObjectId;
  accountCode: string; // e.g., CUR-PTR-001
  openingBalancePaise: number;
  temporaryFundsPaise: number;
  otherDepositsPaise: number;
  personalDrawingsPaise: number;
  otherWithdrawalsPaise: number;
  profitAllocatedPaise: number;
  lossAllocatedPaise: number;
  adjustmentsNetPaise: number;
  currentBalancePaise: number; // Positive = owed to partner, Negative = net drawing
  lastTransactionAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const partnerCurrentAccountSchema = new Schema<IPartnerCurrentAccount>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    temporaryFundsPaise: { type: Number, required: true, default: 0 },
    otherDepositsPaise: { type: Number, required: true, default: 0 },
    personalDrawingsPaise: { type: Number, required: true, default: 0 },
    otherWithdrawalsPaise: { type: Number, required: true, default: 0 },
    profitAllocatedPaise: { type: Number, required: true, default: 0 },
    lossAllocatedPaise: { type: Number, required: true, default: 0 },
    adjustmentsNetPaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
  },
  { timestamps: true, collection: 'partnerCurrentAccounts' },
);

export const PartnerCurrentAccount = mongoose.model<IPartnerCurrentAccount>(
  'PartnerCurrentAccount',
  partnerCurrentAccountSchema,
);
