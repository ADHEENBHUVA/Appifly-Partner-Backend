import { z } from 'zod';
export declare const createPartnerSchema: z.ZodObject<{
    name: z.ZodString;
    profilePhotoUrl: z.ZodOptional<z.ZodString>;
    mobile: z.ZodString;
    email: z.ZodString;
    address: z.ZodOptional<z.ZodString>;
    joiningDate: z.ZodString;
    initialCapitalRupees: z.ZodDefault<z.ZodNumber>;
    partnershipPercentage: z.ZodNumber;
    bankDetails: z.ZodOptional<z.ZodObject<{
        accountHolderName: z.ZodOptional<z.ZodString>;
        bankName: z.ZodOptional<z.ZodString>;
        accountNumber: z.ZodOptional<z.ZodString>;
        ifscCode: z.ZodOptional<z.ZodString>;
        branch: z.ZodOptional<z.ZodString>;
        upiId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    }, {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    }>>;
    panNumber: z.ZodOptional<z.ZodString>;
    status: z.ZodDefault<z.ZodOptional<z.ZodEnum<["active", "inactive", "exited"]>>>;
    notes: z.ZodOptional<z.ZodString>;
    fundInitialCapitalNow: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    initialPaymentMethod: z.ZodOptional<z.ZodEnum<["Cash", "Bank", "UPI", "Other"]>>;
    initialBankAccountId: z.ZodOptional<z.ZodString>;
    initialCashAccountId: z.ZodOptional<z.ZodString>;
    initialReferenceNumber: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "active" | "inactive" | "exited";
    name: string;
    email: string;
    mobile: string;
    joiningDate: string;
    partnershipPercentage: number;
    initialCapitalRupees: number;
    fundInitialCapitalNow: boolean;
    notes?: string | undefined;
    panNumber?: string | undefined;
    address?: string | undefined;
    profilePhotoUrl?: string | undefined;
    bankDetails?: {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    } | undefined;
    initialPaymentMethod?: "Cash" | "Bank" | "UPI" | "Other" | undefined;
    initialBankAccountId?: string | undefined;
    initialCashAccountId?: string | undefined;
    initialReferenceNumber?: string | undefined;
}, {
    name: string;
    email: string;
    mobile: string;
    joiningDate: string;
    partnershipPercentage: number;
    status?: "active" | "inactive" | "exited" | undefined;
    notes?: string | undefined;
    panNumber?: string | undefined;
    address?: string | undefined;
    profilePhotoUrl?: string | undefined;
    bankDetails?: {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    } | undefined;
    initialCapitalRupees?: number | undefined;
    fundInitialCapitalNow?: boolean | undefined;
    initialPaymentMethod?: "Cash" | "Bank" | "UPI" | "Other" | undefined;
    initialBankAccountId?: string | undefined;
    initialCashAccountId?: string | undefined;
    initialReferenceNumber?: string | undefined;
}>;
export declare const updatePartnerSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    profilePhotoUrl: z.ZodOptional<z.ZodString>;
    mobile: z.ZodOptional<z.ZodString>;
    email: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    joiningDate: z.ZodOptional<z.ZodString>;
    initialCapitalRupees: z.ZodOptional<z.ZodNumber>;
    partnershipPercentage: z.ZodOptional<z.ZodNumber>;
    bankDetails: z.ZodOptional<z.ZodObject<{
        accountHolderName: z.ZodOptional<z.ZodString>;
        bankName: z.ZodOptional<z.ZodString>;
        accountNumber: z.ZodOptional<z.ZodString>;
        ifscCode: z.ZodOptional<z.ZodString>;
        branch: z.ZodOptional<z.ZodString>;
        upiId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    }, {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    }>>;
    panNumber: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["active", "inactive", "exited"]>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status?: "active" | "inactive" | "exited" | undefined;
    name?: string | undefined;
    email?: string | undefined;
    notes?: string | undefined;
    panNumber?: string | undefined;
    address?: string | undefined;
    profilePhotoUrl?: string | undefined;
    mobile?: string | undefined;
    joiningDate?: string | undefined;
    partnershipPercentage?: number | undefined;
    bankDetails?: {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    } | undefined;
    initialCapitalRupees?: number | undefined;
}, {
    status?: "active" | "inactive" | "exited" | undefined;
    name?: string | undefined;
    email?: string | undefined;
    notes?: string | undefined;
    panNumber?: string | undefined;
    address?: string | undefined;
    profilePhotoUrl?: string | undefined;
    mobile?: string | undefined;
    joiningDate?: string | undefined;
    partnershipPercentage?: number | undefined;
    bankDetails?: {
        bankName?: string | undefined;
        accountNumber?: string | undefined;
        ifscCode?: string | undefined;
        branch?: string | undefined;
        accountHolderName?: string | undefined;
        upiId?: string | undefined;
    } | undefined;
    initialCapitalRupees?: number | undefined;
}>;
