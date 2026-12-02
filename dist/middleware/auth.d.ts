import { NextFunction, Request, Response } from 'express';
import { PermissionAction, PermissionMap, PermissionModule, UserRole } from '../config/permissions.js';
import { IUser } from '../models/User.js';
export interface AccessTokenPayload {
    sub: string;
    role: UserRole;
    email: string;
}
export interface AuthenticatedRequest extends Request {
    user?: IUser;
    permissions?: PermissionMap;
}
export declare function authenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void>;
export declare function requirePermission(module: PermissionModule, action: PermissionAction): (req: AuthenticatedRequest, _res: Response, next: NextFunction) => void;
export declare function requireRole(...roles: UserRole[]): (req: AuthenticatedRequest, _res: Response, next: NextFunction) => void;
