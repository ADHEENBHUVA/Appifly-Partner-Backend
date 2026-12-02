import { z } from 'zod';
import { PERMISSION_ACTIONS, PERMISSION_MODULES, USER_ROLES } from '../config/permissions.js';
export const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(4),
});
export const refreshSchema = z.object({
    refreshToken: z.string().min(1).optional(),
});
export const changePasswordSchema = z.object({
    currentPassword: z.string().min(4),
    newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});
const permissionActionSchema = z.record(z.enum(PERMISSION_ACTIONS), z.boolean()).optional();
const customPermissionsSchema = z.record(z.enum(PERMISSION_MODULES), permissionActionSchema).optional();
export const createUserSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    role: z.enum(USER_ROLES).default('Master Admin'),
    isActive: z.boolean().optional().default(true),
    linkedPartnerId: z.string().optional(),
    customPermissions: customPermissionsSchema,
});
export const updateUserSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    role: z.enum(USER_ROLES).optional(),
    isActive: z.boolean().optional(),
    linkedPartnerId: z.string().nullable().optional(),
    customPermissions: customPermissionsSchema,
    password: z.string().min(6, 'Password must be at least 6 characters').optional(),
});
//# sourceMappingURL=authValidators.js.map