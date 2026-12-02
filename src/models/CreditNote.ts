import mongoose, { Document, Schema } from 'mongoose';

export interface ICreditNote extends Document {
  _id: mongoose.Types.ObjectId;
  noteNumber: string;
  clientId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  noteDate: Date;
  financialYear: string;
  amountPaise: number;
  reason: string;
  status: 'active' | 'cancelled';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const creditNoteSchema = new Schema<ICreditNote>(
  {
    noteNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    noteDate: { type: Date, required: true },
    financialYear: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'creditNotes' },
);

export const CreditNote = mongoose.model<ICreditNote>('CreditNote', creditNoteSchema);
