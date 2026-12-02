export declare const USER_ROLES: readonly ["Master Admin", "Super Admin", "Admin", "Accountant", "Viewer"];
export type UserRole = (typeof USER_ROLES)[number];
export declare const PERMISSION_ACTIONS: readonly ["view", "create", "edit", "approve", "reverse", "export"];
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export declare const PERMISSION_MODULES: readonly ["partners", "deposits", "withdrawals", "transactions", "ledger", "banking", "profitLoss", "documents", "reports", "notifications", "auditLogs", "settings", "users", "clients", "projects", "invoices", "clientPayments", "clientRefunds", "clientReports"];
export type PermissionModule = (typeof PERMISSION_MODULES)[number];
export type PermissionMap = Record<PermissionModule, Record<PermissionAction, boolean>>;
export declare const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionMap>;
export declare function mergePermissions(role: UserRole, customPermissions?: Partial<Record<PermissionModule, Partial<Record<PermissionAction, boolean>>>>): PermissionMap;
