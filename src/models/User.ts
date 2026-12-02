import mongoose, { Document, Schema } from 'mongoose';
import { PermissionAction, PermissionMap, PermissionModule, USER_ROLES, UserRole } from '../config/permissions.js';

export interface IRefreshTokenRecord {
  tokenHash: string;
  familyId: string;
  userAgent?: string;
  ip?: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt?: Date;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  customPermissions?: Partial<Record<PermissionModule, Partial<Record<PermissionAction, boolean>>>>;
  isActive: boolean;
  linkedPartnerId?: mongoose.Types.ObjectId;
  lastLoginAt?: Date;
  refreshTokens: IRefreshTokenRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshTokenRecord>(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    userAgent: { type: String },
    ip: { type: String },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    revokedAt: { type: Date },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true, default: 'Master Admin' },
    customPermissions: { type: Schema.Types.Mixed, default: undefined },
    isActive: { type: Boolean, default: true, index: true },
    linkedPartnerId: { type: Schema.Types.ObjectId, ref: 'Partner', default: undefined },
    lastLoginAt: { type: Date },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
  },
  { timestamps: true, collection: 'users' },
);

userSchema.index({ 'refreshTokens.tokenHash': 1 });

export const User = mongoose.model<IUser>('User', userSchema);
export type UserPublic = Omit<IUser, 'passwordHash' | 'refreshTokens'> & { permissions: PermissionMap };
