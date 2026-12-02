import mongoose, { ClientSession } from 'mongoose';
import { AuditLog, IAuditLog } from '../models/AuditLog.js';
import { User } from '../models/User.js';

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

export async function recordAuditLog(input: AuditInput): Promise<IAuditLog> {
  let actorEmail = input.actorEmail;
  if (!actorEmail && input.actorId) {
    const actor = await User.findById(input.actorId)
      .select('email')
      .session(input.session || null)
      .lean();
    actorEmail = actor?.email;
  }

  const doc = new AuditLog({
    module: input.module,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    entityRef: input.entityRef,
    actorId: input.actorId,
    actorName: input.actorName,
    actorEmail,
    actorRole: input.actorRole,
    previousValues: input.previousValues,
    updatedValues: input.updatedValues,
    reason: input.reason,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
  return doc.save({ session: input.session || undefined });
}
