import mongoose, { Document, Schema } from 'mongoose';

export const DOCUMENT_CATEGORIES = [
  'Deposit Receipt',
  'Withdrawal Receipt',
  'Bank Statement',
  'Transaction Proof',
  'Partnership Agreement',
  'Capital Document',
  'Loan Agreement',
  'Other Financial Document',
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface IDocumentVersion {
  version: number;
  storageKey: string;
  storageProvider: 'local' | 's3' | 'cloudinary';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: mongoose.Types.ObjectId;
  uploadedAt: Date;
}

export interface IDocumentRecord extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  category: DocumentCategory;
  partnerId?: mongoose.Types.ObjectId;
  transactionId?: mongoose.Types.ObjectId;
  financialYear?: string;
  storageProvider: 'local' | 's3' | 'cloudinary';
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  currentVersion: number;
  versions: IDocumentVersion[];
  notes?: string;
  isArchived: boolean;
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const documentVersionSchema = new Schema<IDocumentVersion>(
  {
    version: { type: Number, required: true },
    storageKey: { type: String, required: true },
    storageProvider: { type: String, enum: ['local', 's3', 'cloudinary'], required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const documentSchema = new Schema<IDocumentRecord>(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: DOCUMENT_CATEGORIES, required: true, index: true },
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', index: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', index: true },
    financialYear: { type: String, trim: true, index: true },
    storageProvider: { type: String, enum: ['local', 's3', 'cloudinary'], default: 'local' },
    storageKey: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    currentVersion: { type: Number, default: 1 },
    versions: { type: [documentVersionSchema], default: [] },
    notes: { type: String, trim: true },
    isArchived: { type: Boolean, default: false },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'documents' },
);

export const DocumentRecord = mongoose.model<IDocumentRecord>('DocumentRecord', documentSchema);
