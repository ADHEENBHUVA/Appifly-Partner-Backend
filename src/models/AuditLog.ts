import mongoose, { Document, Schema } from 'mongoose';

export interface IAuditLog extends Document {
  _id: mongoose.Types.ObjectId;
  module: string;
  action:
    | 'create'
    | 'update'
    | 'approve'
    | 'reject'
    | 'reverse'
    | 'login'
    | 'logout'
    | 'export'
    | 'reconcile'
    | 'settings_update'
    | 'backup';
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

const auditLogSchema = new Schema<IAuditLog>(
  {
    module: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: Schema.Types.ObjectId, index: true },
    entityRef: { type: String, trim: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorName: { type: String, required: true },
    actorEmail: { type: String, trim: true, lowercase: true, index: true },
    actorRole: { type: String, required: true },
    previousValues: { type: Schema.Types.Mixed },
    updatedValues: { type: Schema.Types.Mixed },
    reason: { type: String, trim: true },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'auditLogs' },
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
