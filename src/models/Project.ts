import mongoose, { Document, Schema } from 'mongoose';

export const PROJECT_STATUSES = [
  'Quotation',
  'Confirmed',
  'In Progress',
  'Completed',
  'On Hold',
  'Cancelled',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  projectCode: string; // e.g., PRJ-001
  clientId: mongoose.Types.ObjectId;
  projectName: string;
  description?: string;
  category?: string;
  startDate: Date;
  endDate?: Date;
  contractAmountPaise: number;
  gstApplicable: boolean;
  gstPercentage: number;
  gstAmountPaise: number;
  totalProjectAmountPaise: number;
  receivedAmountPaise: number;
  refundedAmountPaise: number;
  outstandingAmountPaise: number;
  status: ProjectStatus;
  notes?: string;
  contractDocumentIds: mongoose.Types.ObjectId[];
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    projectCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectName: { type: String, required: true, trim: true, index: true },
    description: { type: String, trim: true },
    category: { type: String, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    contractAmountPaise: { type: Number, required: true, min: 0 },
    gstApplicable: { type: Boolean, default: true },
    gstPercentage: { type: Number, min: 0, max: 100, default: 18 },
    gstAmountPaise: { type: Number, default: 0, min: 0 },
    totalProjectAmountPaise: { type: Number, required: true, min: 0 },
    receivedAmountPaise: { type: Number, default: 0, min: 0 },
    refundedAmountPaise: { type: Number, default: 0, min: 0 },
    outstandingAmountPaise: { type: Number, default: 0 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'Confirmed', index: true },
    notes: { type: String, trim: true },
    contractDocumentIds: [{ type: Schema.Types.ObjectId, ref: 'DocumentRecord' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'projects' },
);

projectSchema.index({ clientId: 1, status: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);
