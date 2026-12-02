import mongoose, { ClientSession } from 'mongoose';
import { LedgerAccountType } from '../models/JournalEntryLine.js';
import { IPartner } from '../models/Partner.js';
import { DepositCategory, ITransaction, PaymentMethod, WithdrawalCategory } from '../models/Transaction.js';
export interface ActorContext {
    _id: mongoose.Types.ObjectId;
    name: string;
    role: string;
}
export interface RequestMeta {
    ip?: string;
    userAgent?: string;
}
interface JournalLineDraft {
    accountCode: string;
    accountName: string;
    accountType: LedgerAccountType;
    partnerId?: mongoose.Types.ObjectId;
    bankAccountId?: mongoose.Types.ObjectId;
    cashAccountId?: mongoose.Types.ObjectId;
    debitPaise: number;
    creditPaise: number;
    narration?: string;
}
export declare function createBalancedJournalEntry(params: {
    entryDate: Date;
    financialYear: string;
    transactionId?: mongoose.Types.ObjectId;
    profitAllocationId?: mongoose.Types.ObjectId;
    description: string;
    lines: JournalLineDraft[];
    createdBy: mongoose.Types.ObjectId;
    reversesEntryId?: mongoose.Types.ObjectId;
}, session?: ClientSession | null): Promise<mongoose.Document<unknown, {}, import("../models/JournalEntry.js").IJournalEntry, {}, {}> & import("../models/JournalEntry.js").IJournalEntry & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function postDepositTransaction(input: {
    partnerId: string;
    amountPaise: number;
    depositDate: string | Date;
    paymentMethod: PaymentMethod;
    bankAccountId?: string;
    cashAccountId?: string;
    referenceNumber?: string;
    category: DepositCategory;
    description: string;
    notes?: string;
    attachmentDocumentId?: string;
    idempotencyKey?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function createWithdrawalRequest(input: {
    partnerId: string;
    amountPaise: number;
    withdrawalDate: string | Date;
    paymentMethod: PaymentMethod;
    bankAccountId?: string;
    cashAccountId?: string;
    referenceNumber?: string;
    category: WithdrawalCategory;
    description: string;
    notes?: string;
    attachmentDocumentId?: string;
    idempotencyKey?: string;
    autoApproveIfPermitted?: boolean;
}, actor: ActorContext & {
    canApprove: boolean;
}, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function reviewTransactionApproval(transactionId: string, decision: 'approve' | 'reject', reasonOrNotes: string | undefined, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function postInternalTransfer(input: {
    transferType: 'Bank Transfer' | 'Cash Deposit' | 'Cash Withdrawal';
    amountPaise: number;
    transferDate: string | Date;
    sourceBankAccountId?: string;
    sourceCashAccountId?: string;
    targetBankAccountId?: string;
    targetCashAccountId?: string;
    referenceNumber?: string;
    description: string;
    notes?: string;
    idempotencyKey?: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function updatePendingTransaction(transactionId: string, updates: {
    amountPaise?: number;
    transactionDate?: string;
    paymentMethod?: PaymentMethod;
    bankAccountId?: string;
    cashAccountId?: string;
    referenceNumber?: string;
    description?: string;
    notes?: string;
    reason: string;
}, actor: ActorContext, meta?: RequestMeta): Promise<mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
export declare function reversePostedTransaction(transactionId: string, reason: string, actor: ActorContext, meta?: RequestMeta): Promise<{
    original: mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    };
    reversal: mongoose.Document<unknown, {}, ITransaction, {}, {}> & ITransaction & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    };
}>;
export declare function getPartnerLedgerData(partnerId: string, options?: {
    startDate?: string;
    endDate?: string;
    financialYear?: string;
}): Promise<{
    partner: mongoose.FlattenMaps<IPartner> & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    };
    accounts: {
        capital: (mongoose.FlattenMaps<import("../models/PartnerCapitalAccount.js").IPartnerCapitalAccount> & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        current: (mongoose.FlattenMaps<import("../models/PartnerCurrentAccount.js").IPartnerCurrentAccount> & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        loan: (mongoose.FlattenMaps<import("../models/PartnerLoanAccount.js").IPartnerLoanAccount> & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        expense: (mongoose.FlattenMaps<import("../models/PartnerExpenseAccount.js").IPartnerExpenseAccount> & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
    };
    summary: {
        openingCapitalPaise: number;
        initialCapitalPaise: number;
        additionalCapitalPaise: number;
        totalCapitalContributionsPaise: number;
        capitalWithdrawnPaise: number;
        closingCapitalBalancePaise: number;
        partnerLoansGivenPaise: number;
        loanRepaymentsPaise: number;
        outstandingLoanBalancePaise: number;
        personalDrawingsPaise: number;
        temporaryFundsPaise: number;
        expenseReimbursementsPaise: number;
        profitAllocationsPaise: number;
        lossAllocationsPaise: number;
        currentAccountBalancePaise: number;
        totalWithdrawalsPaise: number;
    };
    entries: {
        _id: string;
        entryDate: Date;
        entryNumber: string;
        transactionNumber: string;
        transactionType: string;
        category: string;
        accountCode: string;
        accountName: string;
        creditPaise: number;
        debitPaise: number;
        runningCapitalPaise: number;
        runningLoanPaise: number;
        runningCurrentPaise: number;
        narration: string;
        status: string;
    }[];
}>;
export {};
