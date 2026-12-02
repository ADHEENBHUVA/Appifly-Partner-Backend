import { z } from 'zod';
import { runDatabaseBackup } from '../jobs/backupJob.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { FinancialYear } from '../models/FinancialYear.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyUsers } from '../services/notificationService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';
export const updateSettingsSchema = z.object({
    companyName: z.string().min(2).optional(),
    legalName: z.string().min(2).optional(),
    registrationNumber: z.string().optional(),
    panNumber: z.string().optional(),
    gstNumber: z.string().optional(),
    address: z.string().optional(),
    financialYearStartMonth: z.number().int().min(1).max(12).optional(),
    emailNotificationsEnabled: z.boolean().optional(),
    accountingPolicy: z
        .object({
        requireWithdrawalApproval: z.boolean().optional(),
        withdrawalApprovalThresholdRupees: z.number().min(0).optional(),
        requireDepositApproval: z.boolean().optional(),
        allowNegativeCashOrBank: z.boolean().optional(),
        allowNegativePartnerCapital: z.boolean().optional(),
        allowProfitRatioDeviation: z.boolean().optional(),
        profitSharingBasis: z.enum(['partnership_percentage', 'custom_allocation']).optional(),
        interestOnCapitalPercent: z.number().min(0).max(100).optional(),
        interestOnLoanPercent: z.number().min(0).max(100).optional(),
    })
        .optional(),
});
export const createFinancialYearSchema = z.object({
    label: z.string().regex(/^\d{4}-\d{2}$/, 'Format must be YYYY-YY e.g. 2026-27'),
    startDate: z.string(),
    endDate: z.string(),
    isCurrent: z.boolean().optional().default(false),
    notes: z.string().optional(),
});
export async function getOrCreateSettings() {
    let settings = await CompanySettings.findOne();
    if (!settings) {
        settings = await CompanySettings.create({});
    }
    return settings;
}
export const getSettings = asyncHandler(async (_req, res) => {
    const settings = await getOrCreateSettings();
    const financialYears = await FinancialYear.find().sort({ startDate: -1 });
    res.json({
        success: true,
        data: { settings, financialYears },
    });
});
export const updateSettings = asyncHandler(async (req, res) => {
    const settings = await getOrCreateSettings();
    const previousValues = settings.toObject();
    const body = req.body;
    if (body.companyName !== undefined)
        settings.companyName = body.companyName;
    if (body.legalName !== undefined)
        settings.legalName = body.legalName;
    if (body.registrationNumber !== undefined)
        settings.registrationNumber = body.registrationNumber;
    if (body.panNumber !== undefined)
        settings.panNumber = body.panNumber;
    if (body.gstNumber !== undefined)
        settings.gstNumber = body.gstNumber;
    if (body.address !== undefined)
        settings.address = body.address;
    if (body.financialYearStartMonth !== undefined) {
        settings.financialYearStartMonth = body.financialYearStartMonth;
    }
    if (body.emailNotificationsEnabled !== undefined) {
        settings.emailNotificationsEnabled = body.emailNotificationsEnabled;
    }
    if (body.accountingPolicy) {
        const p = body.accountingPolicy;
        if (p.requireWithdrawalApproval !== undefined) {
            settings.accountingPolicy.requireWithdrawalApproval = p.requireWithdrawalApproval;
        }
        if (p.withdrawalApprovalThresholdRupees !== undefined) {
            settings.accountingPolicy.withdrawalApprovalThresholdPaise = toPaise(p.withdrawalApprovalThresholdRupees);
        }
        if (p.requireDepositApproval !== undefined) {
            settings.accountingPolicy.requireDepositApproval = p.requireDepositApproval;
        }
        if (p.allowNegativeCashOrBank !== undefined) {
            settings.accountingPolicy.allowNegativeCashOrBank = p.allowNegativeCashOrBank;
        }
        if (p.allowNegativePartnerCapital !== undefined) {
            settings.accountingPolicy.allowNegativePartnerCapital = p.allowNegativePartnerCapital;
        }
        if (p.allowProfitRatioDeviation !== undefined) {
            settings.accountingPolicy.allowProfitRatioDeviation = p.allowProfitRatioDeviation;
        }
        if (p.profitSharingBasis !== undefined) {
            settings.accountingPolicy.profitSharingBasis = p.profitSharingBasis;
        }
        if (p.interestOnCapitalPercent !== undefined) {
            settings.accountingPolicy.interestOnCapitalPercent = p.interestOnCapitalPercent;
        }
        if (p.interestOnLoanPercent !== undefined) {
            settings.accountingPolicy.interestOnLoanPercent = p.interestOnLoanPercent;
        }
    }
    settings.updatedBy = req.user._id;
    await settings.save();
    await recordAuditLog({
        module: 'settings',
        action: 'settings_update',
        entityType: 'CompanySettings',
        entityId: settings._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        previousValues,
        updatedValues: settings.toObject(),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: settings });
});
export const createFinancialYear = asyncHandler(async (req, res) => {
    const { label, startDate, endDate, isCurrent, notes } = req.body;
    const exists = await FinancialYear.findOne({ label });
    if (exists) {
        throw new AppError(`Financial year ${label} already exists`, 409, 'FY_EXISTS');
    }
    if (isCurrent) {
        await FinancialYear.updateMany({}, { isCurrent: false });
    }
    const fy = await FinancialYear.create({
        label,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isCurrent: Boolean(isCurrent),
        notes,
    });
    res.status(201).json({ success: true, data: fy });
});
export const updateFinancialYearStatus = asyncHandler(async (req, res) => {
    const fy = await FinancialYear.findById(req.params.id);
    if (!fy)
        throw new AppError('Financial year not found', 404, 'FY_NOT_FOUND');
    const { status, isCurrent } = req.body;
    if (status) {
        fy.status = status;
        if (status === 'closed') {
            fy.closedAt = new Date();
            fy.closedBy = req.user._id;
        }
        if (status === 'closing' || status === 'closed') {
            await notifyUsers({
                type: 'financial_year_closing',
                title: `Financial Year ${fy.label} ${status === 'closed' ? 'Closed' : 'Closing'}`,
                message: `Financial year ${fy.label} status updated to ${status} by ${req.user.name}.`,
                entityType: 'FinancialYear',
                entityId: fy._id,
            });
        }
    }
    if (isCurrent === true) {
        await FinancialYear.updateMany({ _id: { $ne: fy._id } }, { isCurrent: false });
        fy.isCurrent = true;
    }
    await fy.save();
    res.json({ success: true, data: fy });
});
export const triggerManualBackup = asyncHandler(async (req, res) => {
    const result = await runDatabaseBackup();
    await recordAuditLog({
        module: 'settings',
        action: 'backup',
        entityType: 'Database',
        entityRef: result.filePath,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        updatedValues: { collectionsCount: result.collectionsCount },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: result });
});
//# sourceMappingURL=settingsController.js.map