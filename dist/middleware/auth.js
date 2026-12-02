import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { mergePermissions, } from '../config/permissions.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
export async function authenticate(req, _res, next) {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
        if (!token) {
            return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
        }
        let payload;
        try {
            payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
        }
        catch {
            return next(new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID'));
        }
        const user = await User.findById(payload.sub);
        if (!user || !user.isActive) {
            return next(new AppError('Account is inactive or no longer exists', 401, 'ACCOUNT_INACTIVE'));
        }
        req.user = user;
        req.permissions = mergePermissions(user.role, user.customPermissions);
        next();
    }
    catch (err) {
        next(err);
    }
}
export function requirePermission(module, action) {
    return (req, _res, next) => {
        if (!req.user || !req.permissions) {
            return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
        }
        const allowed = req.permissions[module]?.[action] === true;
        if (!allowed) {
            return next(new AppError(`Insufficient permissions: requires ${module}.${action}`, 403, 'FORBIDDEN'));
        }
        next();
    };
}
export function requireRole(...roles) {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
        }
        if (!roles.includes(req.user.role)) {
            return next(new AppError(`Restricted to roles: ${roles.join(', ')}`, 403, 'FORBIDDEN'));
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map