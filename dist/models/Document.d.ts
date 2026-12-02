import mongoose, { Document } from 'mongoose';
export declare const DOCUMENT_CATEGORIES: readonly ["Deposit Receipt", "Withdrawal Receipt", "Bank Statement", "Transaction Proof", "Partnership Agreement", "Capital Document", "Loan Agreement", "Other Financial Document"];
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
export declare const DocumentRecord: mongoose.Model<IDocumentRecord, {}, {}, {}, mongoose.Document<unknown, {}, IDocumentRecord, {}, {}> & IDocumentRecord & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
