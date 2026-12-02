import { IUser } from '../models/User.js';
export interface RefreshTokenPayload {
    sub: string;
    familyId: string;
    jti: string;
}
export declare function sanitizeUser(user: IUser): {
    id: string;
    name: string;
    email: string;
    role: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer";
    isActive: boolean;
    linkedPartnerId: string | undefined;
    permissions: import("../config/permissions.js").PermissionMap;
    customPermissions: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>>>> | undefined;
    lastLoginAt: Date | undefined;
    createdAt: Date;
};
export declare function signAccessToken(user: IUser): string;
export declare function signRefreshToken(user: IUser, familyId: string): string;
export declare function loginWithCredentials(email: string, password: string, meta: {
    ip?: string;
    userAgent?: string;
}): Promise<{
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        name: string;
        email: string;
        role: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer";
        isActive: boolean;
        linkedPartnerId: string | undefined;
        permissions: import("../config/permissions.js").PermissionMap;
        customPermissions: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>>>> | undefined;
        lastLoginAt: Date | undefined;
        createdAt: Date;
    };
}>;
export declare function rotateRefreshToken(token: string, meta: {
    ip?: string;
    userAgent?: string;
}): Promise<{
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        name: string;
        email: string;
        role: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer";
        isActive: boolean;
        linkedPartnerId: string | undefined;
        permissions: import("../config/permissions.js").PermissionMap;
        customPermissions: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>>>> | undefined;
        lastLoginAt: Date | undefined;
        createdAt: Date;
    };
}>;
export declare function logoutSession(userId: string, refreshToken?: string): Promise<void>;
export declare function hashPassword(password: string): Promise<string>;
