import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerCapitalAccount extends Document {
  _id: mongoose.Types.ObjectId;
  partnerId: mongoose.Types.ObjectId;
  accountCode: string; // e.g., CAP-PTR-001
  openingBalancePaise: number;
  initialCapitalPaise: number;
  additionalCapitalPaise: number;
  capitalWithdrawnPaise: number;
  currentBalancePaise: number;
  lastTransactionAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const partnerCapitalAccountSchema = new Schema<IPartnerCapitalAccount>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true, index: true },
    accountCode: { type: String, required: true, unique: true, trim: true },
    openingBalancePaise: { type: Number, required: true, default: 0 },
    initialCapitalPaise: { type: Number, required: true, default: 0 },
    additionalCapitalPaise: { type: Number, required: true, default: 0 },
    capitalWithdrawnPaise: { type: Number, required: true, default: 0 },
    currentBalancePaise: { type: Number, required: true, default: 0 },
    lastTransactionAt: { type: Date },
  },
  { timestamps: true, collection: 'partnerCapitalAccounts' },
);

export const PartnerCapitalAccount = mongoose.model<IPartnerCapitalAccount>(
  'PartnerCapitalAccount',
  partnerCapitalAccountSchema,
);
