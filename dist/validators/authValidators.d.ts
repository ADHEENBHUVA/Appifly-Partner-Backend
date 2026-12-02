import { z } from 'zod';
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const refreshSchema: z.ZodObject<{
    refreshToken: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    refreshToken?: string | undefined;
}, {
    refreshToken?: string | undefined;
}>;
export declare const changePasswordSchema: z.ZodObject<{
    currentPassword: z.ZodString;
    newPassword: z.ZodString;
}, "strip", z.ZodTypeAny, {
    currentPassword: string;
    newPassword: string;
}, {
    currentPassword: string;
    newPassword: string;
}>;
export declare const createUserSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    role: z.ZodDefault<z.ZodEnum<["Master Admin", "Super Admin", "Admin", "Accountant", "Viewer"]>>;
    isActive: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    linkedPartnerId: z.ZodOptional<z.ZodString>;
    customPermissions: z.ZodOptional<z.ZodRecord<z.ZodEnum<["partners", "deposits", "withdrawals", "transactions", "ledger", "banking", "profitLoss", "documents", "reports", "notifications", "auditLogs", "settings", "users", "clients", "projects", "invoices", "clientPayments", "clientRefunds", "clientReports"]>, z.ZodOptional<z.ZodRecord<z.ZodEnum<["view", "create", "edit", "approve", "reverse", "export"]>, z.ZodBoolean>>>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    email: string;
    role: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer";
    isActive: boolean;
    password: string;
    customPermissions?: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>> | undefined>> | undefined;
    linkedPartnerId?: string | undefined;
}, {
    name: string;
    email: string;
    password: string;
    role?: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer" | undefined;
    customPermissions?: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>> | undefined>> | undefined;
    isActive?: boolean | undefined;
    linkedPartnerId?: string | undefined;
}>;
export declare const updateUserSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    role: z.ZodOptional<z.ZodEnum<["Master Admin", "Super Admin", "Admin", "Accountant", "Viewer"]>>;
    isActive: z.ZodOptional<z.ZodBoolean>;
    linkedPartnerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    customPermissions: z.ZodOptional<z.ZodRecord<z.ZodEnum<["partners", "deposits", "withdrawals", "transactions", "ledger", "banking", "profitLoss", "documents", "reports", "notifications", "auditLogs", "settings", "users", "clients", "projects", "invoices", "clientPayments", "clientRefunds", "clientReports"]>, z.ZodOptional<z.ZodRecord<z.ZodEnum<["view", "create", "edit", "approve", "reverse", "export"]>, z.ZodBoolean>>>>;
    password: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    role?: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer" | undefined;
    customPermissions?: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>> | undefined>> | undefined;
    isActive?: boolean | undefined;
    linkedPartnerId?: string | null | undefined;
    password?: string | undefined;
}, {
    name?: string | undefined;
    role?: "Master Admin" | "Super Admin" | "Admin" | "Accountant" | "Viewer" | undefined;
    customPermissions?: Partial<Record<"partners" | "deposits" | "withdrawals" | "transactions" | "ledger" | "banking" | "profitLoss" | "documents" | "reports" | "notifications" | "auditLogs" | "settings" | "users" | "clients" | "projects" | "invoices" | "clientPayments" | "clientRefunds" | "clientReports", Partial<Record<"create" | "reverse" | "view" | "edit" | "approve" | "export", boolean>> | undefined>> | undefined;
    isActive?: boolean | undefined;
    linkedPartnerId?: string | null | undefined;
    password?: string | undefined;
}>;
