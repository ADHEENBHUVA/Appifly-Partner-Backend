import mongoose, { Document, Schema } from 'mongoose';

export const CLIENT_TYPES = ['Individual', 'Company', 'LLP', 'Partnership', 'Government', 'Other'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const CLIENT_STATUSES = ['active', 'inactive', 'archived'] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export interface IClient extends Document {
  _id: mongoose.Types.ObjectId;
  clientCode: string; // e.g., CLT-001
  name: string;
  companyName?: string;
  mobile: string;
  email: string;
  address?: string;
  gstNumber?: string;
  panNumber?: string;
  clientType: ClientType;
  status: ClientStatus;
  joiningDate: Date;
  openingReceivablePaise: number;
  advanceBalancePaise: number;
  notes?: string;
  documentIds: mongoose.Types.ObjectId[];
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientSchema = new Schema<IClient>(
  {
    clientCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    companyName: { type: String, trim: true, index: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    address: { type: String, trim: true },
    gstNumber: { type: String, trim: true, uppercase: true },
    panNumber: { type: String, trim: true, uppercase: true },
    clientType: { type: String, enum: CLIENT_TYPES, default: 'Company' },
    status: { type: String, enum: CLIENT_STATUSES, default: 'active', index: true },
    joiningDate: { type: Date, required: true, default: Date.now },
    openingReceivablePaise: { type: Number, default: 0 },
    advanceBalancePaise: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true },
    documentIds: [{ type: Schema.Types.ObjectId, ref: 'DocumentRecord' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'clients' },
);

export const Client = mongoose.model<IClient>('Client', clientSchema);
