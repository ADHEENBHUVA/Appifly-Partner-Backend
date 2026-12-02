import mongoose, { Document } from 'mongoose';
import { PermissionAction, PermissionMap, PermissionModule, UserRole } from '../config/permissions.js';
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
export declare const User: mongoose.Model<IUser, {}, {}, {}, mongoose.Document<unknown, {}, IUser, {}, {}> & IUser & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
export type UserPublic = Omit<IUser, 'passwordHash' | 'refreshTokens'> & {
    permissions: PermissionMap;
};
