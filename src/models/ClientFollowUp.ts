import mongoose, { Document, Schema } from 'mongoose';

export interface IClientFollowUp extends Document {
  _id: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  followUpDate: Date;
  commitmentDate?: Date;
  channel: 'Phone' | 'Email' | 'WhatsApp' | 'Meeting' | 'Other';
  status: 'pending' | 'promised' | 'completed' | 'escalated';
  notes: string;
  reminderSent: boolean;
  reminderSentAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientFollowUpSchema = new Schema<IClientFollowUp>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    followUpDate: { type: Date, required: true, index: true },
    commitmentDate: { type: Date },
    channel: {
      type: String,
      enum: ['Phone', 'Email', 'WhatsApp', 'Meeting', 'Other'],
      default: 'Phone',
    },
    status: {
      type: String,
      enum: ['pending', 'promised', 'completed', 'escalated'],
      default: 'pending',
      index: true,
    },
    notes: { type: String, required: true, trim: true },
    reminderSent: { type: Boolean, default: false },
    reminderSentAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'clientFollowUps' },
);

export const ClientFollowUp = mongoose.model<IClientFollowUp>(
  'ClientFollowUp',
  clientFollowUpSchema,
);
