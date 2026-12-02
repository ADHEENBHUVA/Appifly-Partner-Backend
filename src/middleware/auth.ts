import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  PermissionAction,
  PermissionMap,
  PermissionModule,
  UserRole,
  mergePermissions,
} from '../config/permissions.js';
import { IUser, User } from '../models/User.js';
import { AppError } from '../utils/errors.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: IUser;
  permissions?: PermissionMap;
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

    if (!token) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      return next(new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID'));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return next(new AppError('Account is inactive or no longer exists', 401, 'ACCOUNT_INACTIVE'));
    }

    req.user = user;
    req.permissions = mergePermissions(user.role, user.customPermissions);
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(module: PermissionModule, action: PermissionAction) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user || !req.permissions) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const allowed = req.permissions[module]?.[action] === true;
    if (!allowed) {
      return next(
        new AppError(
          `Insufficient permissions: requires ${module}.${action}`,
          403,
          'FORBIDDEN',
        ),
      );
    }
    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(`Restricted to roles: ${roles.join(', ')}`, 403, 'FORBIDDEN'));
    }
    next();
  };
}
