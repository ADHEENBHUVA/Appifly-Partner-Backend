import mongoose, { Document, Schema } from 'mongoose';

export interface IFinancialYear extends Document {
  _id: mongoose.Types.ObjectId;
  label: string; // e.g. "2026-27"
  startDate: Date;
  endDate: Date;
  status: 'open' | 'closing' | 'closed';
  isCurrent: boolean;
  closedAt?: Date;
  closedBy?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const financialYearSchema = new Schema<IFinancialYear>(
  {
    label: { type: String, required: true, unique: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['open', 'closing', 'closed'], default: 'open', index: true },
    isCurrent: { type: Boolean, default: false, index: true },
    closedAt: { type: Date },
    closedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
  },
  { timestamps: true, collection: 'financialYears' },
);

export const FinancialYear = mongoose.model<IFinancialYear>('FinancialYear', financialYearSchema);
