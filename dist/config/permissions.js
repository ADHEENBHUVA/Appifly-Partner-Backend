export const USER_ROLES = [
    'Master Admin',
    'Super Admin',
    'Admin',
    'Accountant',
    'Viewer',
];
export const PERMISSION_ACTIONS = [
    'view',
    'create',
    'edit',
    'approve',
    'reverse',
    'export',
];
export const PERMISSION_MODULES = [
    'partners',
    'deposits',
    'withdrawals',
    'transactions',
    'ledger',
    'banking',
    'profitLoss',
    'documents',
    'reports',
    'notifications',
    'auditLogs',
    'settings',
    'users',
    'clients',
    'projects',
    'invoices',
    'clientPayments',
    'clientRefunds',
    'clientReports',
];
const allTrue = () => ({
    view: true,
    create: true,
    edit: true,
    approve: true,
    reverse: true,
    export: true,
});
const allFalse = () => ({
    view: false,
    create: false,
    edit: false,
    approve: false,
    reverse: false,
    export: false,
});
const masterAdminPermissions = () => ({
    partners: allTrue(),
    deposits: allTrue(),
    withdrawals: allTrue(),
    transactions: allTrue(),
    ledger: allTrue(),
    banking: allTrue(),
    profitLoss: allTrue(),
    documents: allTrue(),
    reports: allTrue(),
    notifications: allTrue(),
    auditLogs: allTrue(),
    settings: allTrue(),
    users: allTrue(),
    clients: allTrue(),
    projects: allTrue(),
    invoices: allTrue(),
    clientPayments: allTrue(),
    clientRefunds: allTrue(),
    clientReports: allTrue(),
});
export const DEFAULT_ROLE_PERMISSIONS = {
    'Master Admin': masterAdminPermissions(),
    'Super Admin': masterAdminPermissions(),
    Admin: {
        partners: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        deposits: { view: true, create: true, edit: true, approve: true, reverse: false, export: true },
        withdrawals: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        transactions: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        ledger: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        banking: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        profitLoss: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        documents: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        reports: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        notifications: { view: true, create: false, edit: true, approve: false, reverse: false, export: false },
        auditLogs: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        settings: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        users: { view: false, create: false, edit: false, approve: false, reverse: false, export: false },
        clients: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        projects: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        invoices: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        clientPayments: { view: true, create: true, edit: true, approve: true, reverse: false, export: true },
        clientRefunds: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        clientReports: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
    },
    Accountant: {
        partners: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        deposits: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        withdrawals: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        transactions: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        ledger: { view: true, create: false, edit: false, approve: false, reverse: false, export: true },
        banking: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        profitLoss: { view: true, create: true, edit: false, approve: false, reverse: false, export: true },
        documents: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        reports: { view: true, create: true, edit: false, approve: false, reverse: false, export: true },
        notifications: { view: true, create: false, edit: true, approve: false, reverse: false, export: false },
        auditLogs: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        settings: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        users: allFalse(),
        clients: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        projects: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        invoices: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        clientPayments: { view: true, create: true, edit: true, approve: false, reverse: false, export: true },
        clientRefunds: { view: true, create: true, edit: false, approve: false, reverse: false, export: true },
        clientReports: { view: true, create: true, edit: false, approve: false, reverse: false, export: true },
    },
    Viewer: {
        partners: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        deposits: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        withdrawals: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        transactions: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        ledger: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        banking: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        profitLoss: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        documents: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        reports: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        notifications: { view: true, create: false, edit: true, approve: false, reverse: false, export: false },
        auditLogs: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        settings: allFalse(),
        users: allFalse(),
        clients: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        projects: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        invoices: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        clientPayments: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        clientRefunds: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
        clientReports: { view: true, create: false, edit: false, approve: false, reverse: false, export: false },
    },
};
export function mergePermissions(role, customPermissions) {
    const base = structuredClone(DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS['Master Admin']);
    if (!customPermissions)
        return base;
    for (const mod of PERMISSION_MODULES) {
        const override = customPermissions[mod];
        if (override) {
            for (const act of PERMISSION_ACTIONS) {
                if (typeof override[act] === 'boolean') {
                    base[mod][act] = override[act];
                }
            }
        }
    }
    return base;
}
//# sourceMappingURL=permissions.js.map