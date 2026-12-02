import { Response } from 'express';
import { z } from 'zod';
export declare const updateSettingsSchema: z.ZodObject<{
    companyName: z.ZodOptional<z.ZodString>;
    legalName: z.ZodOptional<z.ZodString>;
    registrationNumber: z.ZodOptional<z.ZodString>;
    panNumber: z.ZodOptional<z.ZodString>;
    gstNumber: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    financialYearStartMonth: z.ZodOptional<z.ZodNumber>;
    emailNotificationsEnabled: z.ZodOptional<z.ZodBoolean>;
    accountingPolicy: z.ZodOptional<z.ZodObject<{
        requireWithdrawalApproval: z.ZodOptional<z.ZodBoolean>;
        withdrawalApprovalThresholdRupees: z.ZodOptional<z.ZodNumber>;
        requireDepositApproval: z.ZodOptional<z.ZodBoolean>;
        allowNegativeCashOrBank: z.ZodOptional<z.ZodBoolean>;
        allowNegativePartnerCapital: z.ZodOptional<z.ZodBoolean>;
        allowProfitRatioDeviation: z.ZodOptional<z.ZodBoolean>;
        profitSharingBasis: z.ZodOptional<z.ZodEnum<["partnership_percentage", "custom_allocation"]>>;
        interestOnCapitalPercent: z.ZodOptional<z.ZodNumber>;
        interestOnLoanPercent: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        requireWithdrawalApproval?: boolean | undefined;
        requireDepositApproval?: boolean | undefined;
        allowNegativeCashOrBank?: boolean | undefined;
        allowNegativePartnerCapital?: boolean | undefined;
        allowProfitRatioDeviation?: boolean | undefined;
        profitSharingBasis?: "partnership_percentage" | "custom_allocation" | undefined;
        interestOnCapitalPercent?: number | undefined;
        interestOnLoanPercent?: number | undefined;
        withdrawalApprovalThresholdRupees?: number | undefined;
    }, {
        requireWithdrawalApproval?: boolean | undefined;
        requireDepositApproval?: boolean | undefined;
        allowNegativeCashOrBank?: boolean | undefined;
        allowNegativePartnerCapital?: boolean | undefined;
        allowProfitRatioDeviation?: boolean | undefined;
        profitSharingBasis?: "partnership_percentage" | "custom_allocation" | undefined;
        interestOnCapitalPercent?: number | undefined;
        interestOnLoanPercent?: number | undefined;
        withdrawalApprovalThresholdRupees?: number | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    companyName?: string | undefined;
    legalName?: string | undefined;
    registrationNumber?: string | undefined;
    panNumber?: string | undefined;
    gstNumber?: string | undefined;
    address?: string | undefined;
    financialYearStartMonth?: number | undefined;
    accountingPolicy?: {
        requireWithdrawalApproval?: boolean | undefined;
        requireDepositApproval?: boolean | undefined;
        allowNegativeCashOrBank?: boolean | undefined;
        allowNegativePartnerCapital?: boolean | undefined;
        allowProfitRatioDeviation?: boolean | undefined;
        profitSharingBasis?: "partnership_percentage" | "custom_allocation" | undefined;
        interestOnCapitalPercent?: number | undefined;
        interestOnLoanPercent?: number | undefined;
        withdrawalApprovalThresholdRupees?: number | undefined;
    } | undefined;
    emailNotificationsEnabled?: boolean | undefined;
}, {
    companyName?: string | undefined;
    legalName?: string | undefined;
    registrationNumber?: string | undefined;
    panNumber?: string | undefined;
    gstNumber?: string | undefined;
    address?: string | undefined;
    financialYearStartMonth?: number | undefined;
    accountingPolicy?: {
        requireWithdrawalApproval?: boolean | undefined;
        requireDepositApproval?: boolean | undefined;
        allowNegativeCashOrBank?: boolean | undefined;
        allowNegativePartnerCapital?: boolean | undefined;
        allowProfitRatioDeviation?: boolean | undefined;
        profitSharingBasis?: "partnership_percentage" | "custom_allocation" | undefined;
        interestOnCapitalPercent?: number | undefined;
        interestOnLoanPercent?: number | undefined;
        withdrawalApprovalThresholdRupees?: number | undefined;
    } | undefined;
    emailNotificationsEnabled?: boolean | undefined;
}>;
export declare const createFinancialYearSchema: z.ZodObject<{
    label: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    isCurrent: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    startDate: string;
    endDate: string;
    label: string;
    isCurrent: boolean;
    notes?: string | undefined;
}, {
    startDate: string;
    endDate: string;
    label: string;
    notes?: string | undefined;
    isCurrent?: boolean | undefined;
}>;
export declare function getOrCreateSettings(): Promise<import("mongoose").Document<unknown, {}, import("../models/CompanySettings.js").ICompanySettings, {}, {}> & import("../models/CompanySettings.js").ICompanySettings & Required<{
    _id: import("mongoose").Types.ObjectId;
}> & {
    __v: number;
}>;
export declare const getSettings: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const updateSettings: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const createFinancialYear: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const updateFinancialYearStatus: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const triggerManualBackup: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
