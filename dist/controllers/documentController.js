import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import { DOCUMENT_CATEGORIES, DocumentRecord } from '../models/Document.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyUsers } from '../services/notificationService.js';
import { createSignedDownloadToken, getLocalFilePath, getSignedExternalUrl, storeFileBuffer, verifySignedDownloadToken, } from '../services/storageService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
const ALLOWED_EXTENSIONS = new Set([
    '.pdf',
    '.jpg',
    '.jpeg',
    '.png',
    '.doc',
    '.docx',
    '.xls',
    '.xlsx',
    '.csv',
]);
const ALLOWED_MIMES = new Set([
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/csv',
    'text/plain',
]);
export const uploadMiddleware = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
    fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(file.mimetype)) {
            return cb(new AppError('Unsupported file type. Allowed: PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, CSV', 400, 'INVALID_FILE_TYPE'));
        }
        cb(null, true);
    },
});
const uploadMetaSchema = z.object({
    title: z.string().trim().min(2).max(200),
    category: z.enum(DOCUMENT_CATEGORIES),
    partnerId: z.string().optional(),
    transactionId: z.string().optional(),
    financialYear: z.string().optional(),
    notes: z.string().trim().max(1000).optional(),
});
export const listDocuments = asyncHandler(async (req, res) => {
    const { category, partnerId, transactionId, financialYear, search } = req.query;
    const filter = { isArchived: false };
    if (category)
        filter.category = category;
    if (partnerId)
        filter.partnerId = partnerId;
    if (transactionId)
        filter.transactionId = transactionId;
    if (financialYear)
        filter.financialYear = financialYear;
    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: 'i' } },
            { originalName: { $regex: search, $options: 'i' } },
        ];
    }
    const docs = await DocumentRecord.find(filter)
        .populate('partnerId', 'name partnerCode')
        .populate('transactionId', 'transactionNumber type amountPaise')
        .populate('uploadedBy', 'name role')
        .sort({ createdAt: -1 })
        .lean();
    res.json({ success: true, data: docs });
});
export const uploadDocument = asyncHandler(async (req, res) => {
    if (!req.file) {
        throw new AppError('File attachment is required', 400, 'FILE_REQUIRED');
    }
    const parsed = uploadMetaSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError('Invalid document metadata', 400, 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors);
    }
    const stored = await storeFileBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);
    const doc = await DocumentRecord.create({
        title: parsed.data.title,
        category: parsed.data.category,
        partnerId: parsed.data.partnerId || undefined,
        transactionId: parsed.data.transactionId || undefined,
        financialYear: parsed.data.financialYear || undefined,
        storageProvider: stored.storageProvider,
        storageKey: stored.storageKey,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        currentVersion: 1,
        versions: [
            {
                version: 1,
                storageKey: stored.storageKey,
                storageProvider: stored.storageProvider,
                originalName: req.file.originalname,
                mimeType: req.file.mimetype,
                sizeBytes: req.file.size,
                uploadedBy: req.user._id,
                uploadedAt: new Date(),
            },
        ],
        notes: parsed.data.notes,
        uploadedBy: req.user._id,
    });
    await recordAuditLog({
        module: 'documents',
        action: 'create',
        entityType: 'DocumentRecord',
        entityId: doc._id,
        entityRef: doc.title,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        updatedValues: {
            title: doc.title,
            category: doc.category,
            originalName: doc.originalName,
            sizeBytes: doc.sizeBytes,
        },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    await notifyUsers({
        type: 'document_uploaded',
        title: `New Document Uploaded: ${doc.title}`,
        message: `${req.user.name} uploaded ${doc.originalName} under ${doc.category}.`,
        entityType: 'DocumentRecord',
        entityId: doc._id,
        excludeUserId: req.user._id,
    });
    res.status(201).json({ success: true, data: doc });
});
export const replaceDocumentFile = asyncHandler(async (req, res) => {
    if (!req.file)
        throw new AppError('Replacement file is required', 400, 'FILE_REQUIRED');
    const doc = await DocumentRecord.findById(req.params.id);
    if (!doc || doc.isArchived)
        throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    const stored = await storeFileBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);
    const nextVersion = doc.currentVersion + 1;
    doc.versions.push({
        version: nextVersion,
        storageKey: stored.storageKey,
        storageProvider: stored.storageProvider,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        uploadedBy: req.user._id,
        uploadedAt: new Date(),
    });
    doc.currentVersion = nextVersion;
    doc.storageProvider = stored.storageProvider;
    doc.storageKey = stored.storageKey;
    doc.originalName = req.file.originalname;
    doc.mimeType = req.file.mimetype;
    doc.sizeBytes = req.file.size;
    if (req.body.notes)
        doc.notes = req.body.notes;
    await doc.save();
    await recordAuditLog({
        module: 'documents',
        action: 'update',
        entityType: 'DocumentRecord',
        entityId: doc._id,
        entityRef: doc.title,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        updatedValues: { currentVersion: nextVersion, originalName: doc.originalName },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: doc });
});
export const getSignedDocumentLink = asyncHandler(async (req, res) => {
    const doc = await DocumentRecord.findById(req.params.id).lean();
    if (!doc || doc.isArchived) {
        throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }
    const externalUrl = await getSignedExternalUrl(doc.storageProvider, doc.storageKey);
    if (externalUrl) {
        res.json({ success: true, data: { url: externalUrl, expiresInSeconds: 300 } });
        return;
    }
    const token = createSignedDownloadToken(String(doc._id), 300);
    const mode = req.query.mode === 'preview' ? 'preview' : 'download';
    res.json({
        success: true,
        data: {
            url: `/api/v1/documents/${doc._id}/file?token=${encodeURIComponent(token)}&mode=${mode}`,
            expiresInSeconds: 300,
        },
    });
});
export const serveSignedDocumentFile = asyncHandler(async (req, res) => {
    const token = String(req.query.token || '');
    const mode = req.query.mode === 'preview' ? 'inline' : 'attachment';
    if (!verifySignedDownloadToken(String(req.params.id), token)) {
        throw new AppError('Invalid or expired download signature', 403, 'INVALID_SIGNATURE');
    }
    const doc = await DocumentRecord.findById(req.params.id).lean();
    if (!doc || doc.isArchived)
        throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    const filePath = getLocalFilePath(doc.storageKey);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `${mode}; filename="${doc.originalName.replace(/"/g, '')}"`);
    res.sendFile(filePath);
});
//# sourceMappingURL=documentController.js.map