import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { mergePermissions } from '../config/permissions.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { recordAuditLog } from './auditService.js';
function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}
function parseDurationMs(expr, fallbackMs) {
    const match = expr.match(/^(\d+)([smhd])$/);
    if (!match)
        return fallbackMs;
    const val = Number(match[1]);
    const unit = match[2];
    const multipliers = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };
    return val * multipliers[unit];
}
export function sanitizeUser(user) {
    return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        linkedPartnerId: user.linkedPartnerId?.toString(),
        permissions: mergePermissions(user.role, user.customPermissions),
        customPermissions: user.customPermissions,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
    };
}
export function signAccessToken(user) {
    return jwt.sign({
        sub: user._id.toString(),
        role: user.role,
        email: user.email,
    }, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_EXPIRES_IN });
}
export function signRefreshToken(user, familyId) {
    return jwt.sign({
        sub: user._id.toString(),
        familyId,
        jti: crypto.randomUUID(),
    }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN });
}
export async function loginWithCredentials(email, password, meta) {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) {
        throw new AppError('Your account has been deactivated', 403, 'ACCOUNT_INACTIVE');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    const familyId = crypto.randomUUID();
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user, familyId);
    const refreshTtlMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    // Prune expired tokens and keep active sessions bounded
    const now = new Date();
    user.refreshTokens = user.refreshTokens
        .filter((rt) => rt.expiresAt > now && !rt.revokedAt)
        .slice(-9);
    user.refreshTokens.push({
        tokenHash: hashToken(refreshToken),
        familyId,
        userAgent: meta.userAgent,
        ip: meta.ip,
        expiresAt: new Date(Date.now() + refreshTtlMs),
        createdAt: now,
    });
    user.lastLoginAt = now;
    await user.save();
    await recordAuditLog({
        module: 'auth',
        action: 'login',
        entityType: 'User',
        entityId: user._id,
        entityRef: user.email,
        actorId: user._id,
        actorName: user.name,
        actorEmail: user.email,
        actorRole: user.role,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
    });
    return {
        accessToken,
        refreshToken,
        user: sanitizeUser(user),
    };
}
export async function rotateRefreshToken(token, meta) {
    let payload;
    try {
        payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    }
    catch {
        throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_TOKEN_INVALID');
    }
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
        throw new AppError('User inactive or not found', 401, 'ACCOUNT_INACTIVE');
    }
    const tokenHash = hashToken(token);
    const existing = user.refreshTokens.find((rt) => rt.tokenHash === tokenHash);
    if (!existing) {
        // Possible reuse or unknown token: revoke all tokens in that family
        user.refreshTokens.forEach((rt) => {
            if (rt.familyId === payload.familyId && !rt.revokedAt) {
                rt.revokedAt = new Date();
            }
        });
        await user.save();
        throw new AppError('Refresh token reuse detected. Session revoked.', 401, 'TOKEN_REUSE_DETECTED');
    }
    if (existing.revokedAt || existing.expiresAt <= new Date()) {
        // Reuse of revoked token -> revoke entire family
        user.refreshTokens.forEach((rt) => {
            if (rt.familyId === existing.familyId && !rt.revokedAt) {
                rt.revokedAt = new Date();
            }
        });
        await user.save();
        throw new AppError('Refresh token expired or revoked', 401, 'REFRESH_TOKEN_REVOKED');
    }
    // Revoke current token and issue replacement in same family
    existing.revokedAt = new Date();
    const nextRefreshToken = signRefreshToken(user, existing.familyId);
    const nextAccessToken = signAccessToken(user);
    const refreshTtlMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    user.refreshTokens.push({
        tokenHash: hashToken(nextRefreshToken),
        familyId: existing.familyId,
        userAgent: meta.userAgent,
        ip: meta.ip,
        expiresAt: new Date(Date.now() + refreshTtlMs),
        createdAt: new Date(),
    });
    await user.save();
    return {
        accessToken: nextAccessToken,
        refreshToken: nextRefreshToken,
        user: sanitizeUser(user),
    };
}
export async function logoutSession(userId, refreshToken) {
    const user = await User.findById(userId);
    if (!user)
        return;
    if (refreshToken) {
        const tokenHash = hashToken(refreshToken);
        const match = user.refreshTokens.find((rt) => rt.tokenHash === tokenHash);
        if (match) {
            user.refreshTokens.forEach((rt) => {
                if (rt.familyId === match.familyId && !rt.revokedAt) {
                    rt.revokedAt = new Date();
                }
            });
        }
    }
    else {
        user.refreshTokens.forEach((rt) => {
            if (!rt.revokedAt)
                rt.revokedAt = new Date();
        });
    }
    await user.save();
}
export async function hashPassword(password) {
    return bcrypt.hash(password, 12);
}
//# sourceMappingURL=authService.js.map