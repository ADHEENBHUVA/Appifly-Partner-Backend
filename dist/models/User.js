import mongoose, { Schema } from 'mongoose';
import { USER_ROLES } from '../config/permissions.js';
const refreshTokenSchema = new Schema({
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    userAgent: { type: String },
    ip: { type: String },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    revokedAt: { type: Date },
}, { _id: false });
const userSchema = new Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true, default: 'Master Admin' },
    customPermissions: { type: Schema.Types.Mixed, default: undefined },
    isActive: { type: Boolean, default: true, index: true },
    linkedPartnerId: { type: Schema.Types.ObjectId, ref: 'Partner', default: undefined },
    lastLoginAt: { type: Date },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
}, { timestamps: true, collection: 'users' });
userSchema.index({ 'refreshTokens.tokenHash': 1 });
export const User = mongoose.model('User', userSchema);
//# sourceMappingURL=User.js.map