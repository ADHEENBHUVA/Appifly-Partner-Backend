import { Response } from 'express';
import { z } from 'zod';
export declare const createBankAccountSchema: z.ZodObject<{
    accountName: z.ZodString;
    bankName: z.ZodString;
    accountNumber: z.ZodString;
    ifscCode: z.ZodString;
    branch: z.ZodOptional<z.ZodString>;
    accountType: z.ZodDefault<z.ZodEnum<["Current", "Savings", "Overdraft"]>>;
    openingBalanceRupees: z.ZodDefault<z.ZodNumber>;
    isPrimary: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    accountType: "Current" | "Savings" | "Overdraft";
    isPrimary: boolean;
    openingBalanceRupees: number;
    notes?: string | undefined;
    branch?: string | undefined;
}, {
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    notes?: string | undefined;
    branch?: string | undefined;
    accountType?: "Current" | "Savings" | "Overdraft" | undefined;
    isPrimary?: boolean | undefined;
    openingBalanceRupees?: number | undefined;
}>;
export declare const updateBankAccountSchema: z.ZodObject<{
    accountName: z.ZodOptional<z.ZodString>;
    bankName: z.ZodOptional<z.ZodString>;
    ifscCode: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    accountType: z.ZodOptional<z.ZodEnum<["Current", "Savings", "Overdraft"]>>;
    isPrimary: z.ZodOptional<z.ZodBoolean>;
    status: z.ZodOptional<z.ZodEnum<["active", "inactive", "closed"]>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status?: "active" | "inactive" | "closed" | undefined;
    accountName?: string | undefined;
    notes?: string | undefined;
    bankName?: string | undefined;
    ifscCode?: string | undefined;
    branch?: string | undefined;
    accountType?: "Current" | "Savings" | "Overdraft" | undefined;
    isPrimary?: boolean | undefined;
}, {
    status?: "active" | "inactive" | "closed" | undefined;
    accountName?: string | undefined;
    notes?: string | undefined;
    bankName?: string | undefined;
    ifscCode?: string | undefined;
    branch?: string | undefined;
    accountType?: "Current" | "Savings" | "Overdraft" | undefined;
    isPrimary?: boolean | undefined;
}>;
export declare const reconcileAccountSchema: z.ZodObject<{
    accountKind: z.ZodEnum<["bank", "cash"]>;
    accountId: z.ZodString;
    statementDate: z.ZodString;
    statementBalanceRupees: z.ZodNumber;
    transactionIds: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    accountKind: "bank" | "cash";
    accountId: string;
    statementDate: string;
    statementBalanceRupees: number;
    transactionIds: string[];
    notes?: string | undefined;
}, {
    accountKind: "bank" | "cash";
    accountId: string;
    statementDate: string;
    statementBalanceRupees: number;
    notes?: string | undefined;
    transactionIds?: string[] | undefined;
}>;
export declare const listBankAndCashAccounts: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const createBankAccount: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const updateBankAccount: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const createInternalTransfer: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const reconcileAccount: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const getAccountHistory: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const getCashFlowStatement: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
