import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerBankDetails {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branch?: string;
  upiId?: string;
}

export interface IPartner extends Document {
  _id: mongoose.Types.ObjectId;
  partnerCode: string; // e.g., PTR-001
  name: string;
  profilePhotoUrl?: string;
  mobile: string;
  email: string;
  address?: string;
  joiningDate: Date;
  initialCapitalPaise: number;
  partnershipPercentage: number;
  bankDetails?: IPartnerBankDetails;
  panNumber?: string;
  status: 'active' | 'inactive' | 'exited';
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const partnerBankDetailsSchema = new Schema<IPartnerBankDetails>(
  {
    accountHolderName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    branch: { type: String, trim: true },
    upiId: { type: String, trim: true },
  },
  { _id: false },
);

const partnerSchema = new Schema<IPartner>(
  {
    partnerCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    profilePhotoUrl: { type: String, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    address: { type: String, trim: true },
    joiningDate: { type: Date, required: true },
    initialCapitalPaise: { type: Number, required: true, min: 0, default: 0 },
    partnershipPercentage: { type: Number, required: true, min: 0, max: 100 },
    bankDetails: { type: partnerBankDetailsSchema, default: undefined },
    panNumber: { type: String, trim: true, uppercase: true },
    status: { type: String, enum: ['active', 'inactive', 'exited'], default: 'active', index: true },
    notes: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'partners' },
);

export const Partner = mongoose.model<IPartner>('Partner', partnerSchema);
