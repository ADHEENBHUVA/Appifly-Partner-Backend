import { DEFAULT_ROLE_PERMISSIONS } from '../config/permissions.js';
import { User } from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { hashPassword, sanitizeUser } from '../services/authService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
export const listUsers = asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({
        success: true,
        data: users.map(sanitizeUser),
        meta: { defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS },
    });
});
export const createUser = asyncHandler(async (req, res) => {
    const { name, email, password, role = 'Master Admin', isActive, linkedPartnerId, customPermissions } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
        throw new AppError('A user with this email already exists', 409, 'EMAIL_EXISTS');
    }
    const passwordHash = await hashPassword(password);
    const created = await User.create({
        name,
        email: email.toLowerCase().trim(),
        passwordHash,
        role,
        isActive: isActive ?? true,
        linkedPartnerId: linkedPartnerId || undefined,
        customPermissions,
    });
    await recordAuditLog({
        module: 'users',
        action: 'create',
        entityType: 'User',
        entityId: created._id,
        entityRef: created.email,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        updatedValues: { name: created.name, email: created.email, role: created.role },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, data: sanitizeUser(created) });
});
export const updateUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user)
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const previousValues = {
        name: user.name,
        role: user.role,
        isActive: user.isActive,
        customPermissions: user.customPermissions,
    };
    const { name, role, isActive, linkedPartnerId, customPermissions, password } = req.body;
    if (name !== undefined)
        user.name = name;
    if (role !== undefined)
        user.role = role;
    if (isActive !== undefined) {
        if (String(user._id) === String(req.user._id) && isActive === false) {
            throw new AppError('You cannot deactivate your own Super Admin account', 400, 'SELF_DEACTIVATE');
        }
        user.isActive = isActive;
    }
    if (linkedPartnerId !== undefined) {
        user.linkedPartnerId = linkedPartnerId ? linkedPartnerId : undefined;
    }
    if (customPermissions !== undefined)
        user.customPermissions = customPermissions;
    if (password)
        user.passwordHash = await hashPassword(password);
    await user.save();
    await recordAuditLog({
        module: 'users',
        action: 'update',
        entityType: 'User',
        entityId: user._id,
        entityRef: user.email,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        previousValues,
        updatedValues: {
            name: user.name,
            role: user.role,
            isActive: user.isActive,
            customPermissions: user.customPermissions,
        },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: sanitizeUser(user) });
});
//# sourceMappingURL=userController.js.map