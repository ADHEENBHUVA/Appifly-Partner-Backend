import { Response } from 'express';
import { z } from 'zod';
export declare const updateProfitPercentagesSchema: z.ZodObject<{
    allowDeviation: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    ratios: z.ZodArray<z.ZodObject<{
        partnerId: z.ZodString;
        percentage: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        partnerId: string;
        percentage: number;
    }, {
        partnerId: string;
        percentage: number;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    ratios: {
        partnerId: string;
        percentage: number;
    }[];
    allowDeviation: boolean;
}, {
    ratios: {
        partnerId: string;
        percentage: number;
    }[];
    allowDeviation?: boolean | undefined;
}>;
export declare const createProfitAllocationSchema: z.ZodObject<{
    allocationType: z.ZodEnum<["profit", "loss"]>;
    totalAmountRupees: z.ZodNumber;
    allocationDate: z.ZodString;
    financialYear: z.ZodOptional<z.ZodString>;
    description: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    customShares: z.ZodOptional<z.ZodArray<z.ZodObject<{
        partnerId: z.ZodString;
        percentage: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        partnerId: string;
        percentage: number;
    }, {
        partnerId: string;
        percentage: number;
    }>, "many">>;
    autoApprove: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    description: string;
    allocationDate: string;
    allocationType: "profit" | "loss";
    totalAmountRupees: number;
    autoApprove: boolean;
    notes?: string | undefined;
    financialYear?: string | undefined;
    customShares?: {
        partnerId: string;
        percentage: number;
    }[] | undefined;
}, {
    description: string;
    allocationDate: string;
    allocationType: "profit" | "loss";
    totalAmountRupees: number;
    notes?: string | undefined;
    financialYear?: string | undefined;
    customShares?: {
        partnerId: string;
        percentage: number;
    }[] | undefined;
    autoApprove?: boolean | undefined;
}>;
export declare const listProfitAllocations: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const updateProfitPercentages: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const createProfitAllocation: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const approveProfitAllocation: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
