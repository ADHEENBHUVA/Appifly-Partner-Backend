import mongoose, { Document } from 'mongoose';
export interface IAuditLog extends Document {
    _id: mongoose.Types.ObjectId;
    module: string;
    action: 'create' | 'update' | 'approve' | 'reject' | 'reverse' | 'login' | 'logout' | 'export' | 'reconcile' | 'settings_update' | 'backup';
    entityType: string;
    entityId?: mongoose.Types.ObjectId;
    entityRef?: string;
    actorId: mongoose.Types.ObjectId;
    actorName: string;
    actorEmail?: string;
    actorRole: string;
    previousValues?: Record<string, unknown>;
    updatedValues?: Record<string, unknown>;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
    createdAt: Date;
}
export declare const AuditLog: mongoose.Model<IAuditLog, {}, {}, {}, mongoose.Document<unknown, {}, IAuditLog, {}, {}> & IAuditLog & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
