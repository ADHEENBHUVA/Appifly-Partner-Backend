import { Response } from 'express';
import { z } from 'zod';
export declare const createInvoiceSchema: z.ZodObject<{
    invoiceNumber: z.ZodOptional<z.ZodString>;
    invoicePrefix: z.ZodOptional<z.ZodString>;
    invoiceType: z.ZodEnum<["GST Invoice", "Non-GST Invoice", "Proforma Invoice", "Credit Note", "Debit Note"]>;
    clientId: z.ZodString;
    projectId: z.ZodOptional<z.ZodString>;
    invoiceDate: z.ZodString;
    dueDate: z.ZodString;
    discountRupees: z.ZodDefault<z.ZodNumber>;
    gstType: z.ZodDefault<z.ZodEnum<["CGST_SGST", "IGST", "NONE"]>>;
    gstPercentage: z.ZodDefault<z.ZodNumber>;
    items: z.ZodArray<z.ZodObject<{
        description: z.ZodString;
        hsnSacCode: z.ZodOptional<z.ZodString>;
        quantity: z.ZodNumber;
        unitPriceRupees: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        description: string;
        quantity: number;
        unitPriceRupees: number;
        hsnSacCode?: string | undefined;
    }, {
        description: string;
        quantity: number;
        unitPriceRupees: number;
        hsnSacCode?: string | undefined;
    }>, "many">;
    notes: z.ZodOptional<z.ZodString>;
    termsAndConditions: z.ZodOptional<z.ZodString>;
    digitalPaymentDetails: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    items: {
        description: string;
        quantity: number;
        unitPriceRupees: number;
        hsnSacCode?: string | undefined;
    }[];
    clientId: string;
    invoiceType: "GST Invoice" | "Non-GST Invoice" | "Proforma Invoice" | "Credit Note" | "Debit Note";
    invoiceDate: string;
    dueDate: string;
    gstType: "CGST_SGST" | "IGST" | "NONE";
    gstPercentage: number;
    discountRupees: number;
    notes?: string | undefined;
    projectId?: string | undefined;
    invoiceNumber?: string | undefined;
    invoicePrefix?: string | undefined;
    termsAndConditions?: string | undefined;
    digitalPaymentDetails?: string | undefined;
}, {
    items: {
        description: string;
        quantity: number;
        unitPriceRupees: number;
        hsnSacCode?: string | undefined;
    }[];
    clientId: string;
    invoiceType: "GST Invoice" | "Non-GST Invoice" | "Proforma Invoice" | "Credit Note" | "Debit Note";
    invoiceDate: string;
    dueDate: string;
    notes?: string | undefined;
    projectId?: string | undefined;
    invoiceNumber?: string | undefined;
    invoicePrefix?: string | undefined;
    gstType?: "CGST_SGST" | "IGST" | "NONE" | undefined;
    gstPercentage?: number | undefined;
    termsAndConditions?: string | undefined;
    digitalPaymentDetails?: string | undefined;
    discountRupees?: number | undefined;
}>;
export declare const listInvoices: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const getInvoiceById: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const createInvoice: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const cancelInvoice: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
export declare const downloadInvoicePdf: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
