import { z } from 'zod';
export declare const createDepositSchema: z.ZodObject<{
    partnerId: z.ZodString;
    amountRupees: z.ZodNumber;
    depositDate: z.ZodString;
    paymentMethod: z.ZodEnum<["Cash", "Bank", "UPI", "Other"]>;
    bankAccountId: z.ZodOptional<z.ZodString>;
    cashAccountId: z.ZodOptional<z.ZodString>;
    referenceNumber: z.ZodOptional<z.ZodString>;
    category: z.ZodEnum<["Initial Capital", "Additional Capital", "Partner Loan", "Temporary Funds", "Other Approved Deposits"]>;
    description: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    attachmentDocumentId: z.ZodOptional<z.ZodString>;
    idempotencyKey: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    description: string;
    category: "Partner Loan" | "Initial Capital" | "Additional Capital" | "Temporary Funds" | "Other Approved Deposits";
    partnerId: string;
    paymentMethod: "Cash" | "Bank" | "UPI" | "Other";
    amountRupees: number;
    depositDate: string;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    attachmentDocumentId?: string | undefined;
}, {
    description: string;
    category: "Partner Loan" | "Initial Capital" | "Additional Capital" | "Temporary Funds" | "Other Approved Deposits";
    partnerId: string;
    paymentMethod: "Cash" | "Bank" | "UPI" | "Other";
    amountRupees: number;
    depositDate: string;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    attachmentDocumentId?: string | undefined;
}>;
export declare const createWithdrawalSchema: z.ZodObject<{
    partnerId: z.ZodString;
    amountRupees: z.ZodNumber;
    withdrawalDate: z.ZodString;
    paymentMethod: z.ZodEnum<["Cash", "Bank", "UPI", "Other"]>;
    bankAccountId: z.ZodOptional<z.ZodString>;
    cashAccountId: z.ZodOptional<z.ZodString>;
    referenceNumber: z.ZodOptional<z.ZodString>;
    category: z.ZodEnum<["Personal Drawing", "Capital Withdrawal", "Loan Repayment", "Expense Reimbursement", "Other Approved Withdrawal"]>;
    description: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    attachmentDocumentId: z.ZodOptional<z.ZodString>;
    idempotencyKey: z.ZodOptional<z.ZodString>;
    autoApproveIfPermitted: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    description: string;
    category: "Capital Withdrawal" | "Loan Repayment" | "Expense Reimbursement" | "Personal Drawing" | "Other Approved Withdrawal";
    partnerId: string;
    paymentMethod: "Cash" | "Bank" | "UPI" | "Other";
    amountRupees: number;
    withdrawalDate: string;
    autoApproveIfPermitted: boolean;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    attachmentDocumentId?: string | undefined;
}, {
    description: string;
    category: "Capital Withdrawal" | "Loan Repayment" | "Expense Reimbursement" | "Personal Drawing" | "Other Approved Withdrawal";
    partnerId: string;
    paymentMethod: "Cash" | "Bank" | "UPI" | "Other";
    amountRupees: number;
    withdrawalDate: string;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    attachmentDocumentId?: string | undefined;
    autoApproveIfPermitted?: boolean | undefined;
}>;
export declare const reviewApprovalSchema: z.ZodObject<{
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reason?: string | undefined;
}, {
    reason?: string | undefined;
}>;
export declare const updatePendingTransactionSchema: z.ZodObject<{
    amountRupees: z.ZodOptional<z.ZodNumber>;
    transactionDate: z.ZodOptional<z.ZodString>;
    paymentMethod: z.ZodOptional<z.ZodEnum<["Cash", "Bank", "UPI", "Other"]>>;
    bankAccountId: z.ZodOptional<z.ZodString>;
    cashAccountId: z.ZodOptional<z.ZodString>;
    referenceNumber: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
    description?: string | undefined;
    notes?: string | undefined;
    transactionDate?: string | undefined;
    paymentMethod?: "Cash" | "Bank" | "UPI" | "Other" | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    amountRupees?: number | undefined;
}, {
    reason: string;
    description?: string | undefined;
    notes?: string | undefined;
    transactionDate?: string | undefined;
    paymentMethod?: "Cash" | "Bank" | "UPI" | "Other" | undefined;
    bankAccountId?: string | undefined;
    cashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    amountRupees?: number | undefined;
}>;
export declare const reverseTransactionSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export declare const internalTransferSchema: z.ZodObject<{
    transferType: z.ZodEnum<["Bank Transfer", "Cash Deposit", "Cash Withdrawal"]>;
    amountRupees: z.ZodNumber;
    transferDate: z.ZodString;
    sourceBankAccountId: z.ZodOptional<z.ZodString>;
    sourceCashAccountId: z.ZodOptional<z.ZodString>;
    targetBankAccountId: z.ZodOptional<z.ZodString>;
    targetCashAccountId: z.ZodOptional<z.ZodString>;
    referenceNumber: z.ZodOptional<z.ZodString>;
    description: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    idempotencyKey: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    description: string;
    transferType: "Bank Transfer" | "Cash Deposit" | "Cash Withdrawal";
    amountRupees: number;
    transferDate: string;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    targetBankAccountId?: string | undefined;
    targetCashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    sourceBankAccountId?: string | undefined;
    sourceCashAccountId?: string | undefined;
}, {
    description: string;
    transferType: "Bank Transfer" | "Cash Deposit" | "Cash Withdrawal";
    amountRupees: number;
    transferDate: string;
    notes?: string | undefined;
    idempotencyKey?: string | undefined;
    targetBankAccountId?: string | undefined;
    targetCashAccountId?: string | undefined;
    referenceNumber?: string | undefined;
    sourceBankAccountId?: string | undefined;
    sourceCashAccountId?: string | undefined;
}>;
