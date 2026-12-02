import mongoose, { Document, Schema } from 'mongoose';

export interface IPartnerShareLine {
  partnerId: mongoose.Types.ObjectId;
  partnerName: string;
  percentage: number;
  allocatedAmountPaise: number; // positive for profit, negative for loss
  transactionId?: mongoose.Types.ObjectId;
}

export interface IProfitAllocation extends Document {
  _id: mongoose.Types.ObjectId;
  allocationNumber: string;
  financialYear: string;
  allocationType: 'profit' | 'loss';
  allocationDate: Date;
  totalAmountPaise: number;
  description: string;
  notes?: string;
  allowRatioDeviation: boolean;
  shares: IPartnerShareLine[];
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'reversed';
  journalEntryId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  rejectedBy?: mongoose.Types.ObjectId;
  rejectedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const partnerShareLineSchema = new Schema<IPartnerShareLine>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
    partnerName: { type: String, required: true },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    allocatedAmountPaise: { type: Number, required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
  },
  { _id: false },
);

const profitAllocationSchema = new Schema<IProfitAllocation>(
  {
    allocationNumber: { type: String, required: true, unique: true, trim: true },
    financialYear: { type: String, required: true, trim: true, index: true },
    allocationType: { type: String, enum: ['profit', 'loss'], required: true },
    allocationDate: { type: Date, required: true, index: true },
    totalAmountPaise: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    allowRatioDeviation: { type: Boolean, default: false },
    shares: { type: [partnerShareLineSchema], required: true },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'reversed'],
      default: 'pending',
      index: true,
    },
    journalEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
  },
  { timestamps: true, collection: 'profitAllocations' },
);

export const ProfitAllocation = mongoose.model<IProfitAllocation>(
  'ProfitAllocation',
  profitAllocationSchema,
);
