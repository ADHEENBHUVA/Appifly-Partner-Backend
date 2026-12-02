import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { hashPassword, loginWithCredentials, logoutSession, rotateRefreshToken, sanitizeUser, } from '../services/authService.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
const REFRESH_COOKIE_NAME = 'pms_refresh_token';
function getRefreshCookieOptions() {
    return {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
        path: '/api/v1/auth',
        maxAge: 15 * 24 * 60 * 60 * 1000,
    };
}
export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const result = await loginWithCredentials(email, password, {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.json({
        success: true,
        data: {
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            user: result.user,
        },
    });
});
export const refresh = asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (!token) {
        throw new AppError('Refresh token not provided', 401, 'REFRESH_TOKEN_MISSING');
    }
    const result = await rotateRefreshToken(token, {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.json({
        success: true,
        data: {
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            user: result.user,
        },
    });
});
export const logout = asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (req.user) {
        await logoutSession(req.user._id.toString(), token);
        await recordAuditLog({
            module: 'auth',
            action: 'logout',
            entityType: 'User',
            entityId: req.user._id,
            entityRef: req.user.email,
            actorId: req.user._id,
            actorName: req.user.name,
            actorRole: req.user.role,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    res.json({ success: true, message: 'Logged out successfully' });
});
export const getMe = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    res.json({
        success: true,
        data: sanitizeUser(req.user),
    });
});
export const changePassword = asyncHandler(async (req, res) => {
    if (!req.user)
        throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    const { currentPassword, newPassword } = req.body;
    const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!valid) {
        throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
    }
    req.user.passwordHash = await hashPassword(newPassword);
    req.user.refreshTokens.forEach((rt) => {
        if (!rt.revokedAt)
            rt.revokedAt = new Date();
    });
    await req.user.save();
    res.json({ success: true, message: 'Password updated successfully' });
});
//# sourceMappingURL=authController.js.map