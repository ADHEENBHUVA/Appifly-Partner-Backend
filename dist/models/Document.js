import mongoose, { Schema } from 'mongoose';
export const DOCUMENT_CATEGORIES = [
    'Deposit Receipt',
    'Withdrawal Receipt',
    'Bank Statement',
    'Transaction Proof',
    'Partnership Agreement',
    'Capital Document',
    'Loan Agreement',
    'Other Financial Document',
];
const documentVersionSchema = new Schema({
    version: { type: Number, required: true },
    storageKey: { type: String, required: true },
    storageProvider: { type: String, enum: ['local', 's3', 'cloudinary'], required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const documentSchema = new Schema({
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
}, { timestamps: true, collection: 'documents' });
export const DocumentRecord = mongoose.model('DocumentRecord', documentSchema);
//# sourceMappingURL=Document.js.map