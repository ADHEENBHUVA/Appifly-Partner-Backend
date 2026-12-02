import mongoose, { ClientSession } from 'mongoose';
import { IAuditLog } from '../models/AuditLog.js';
export interface AuditInput {
    module: string;
    action: IAuditLog['action'];
    entityType: string;
    entityId?: mongoose.Types.ObjectId | string;
    entityRef?: string;
    actorId: mongoose.Types.ObjectId | string;
    actorName: string;
    actorEmail?: string;
    actorRole: string;
    previousValues?: Record<string, unknown>;
    updatedValues?: Record<string, unknown>;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
    session?: ClientSession | null;
}
export declare function recordAuditLog(input: AuditInput): Promise<IAuditLog>;
