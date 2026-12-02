import mongoose from 'mongoose';
import { runInTransaction } from '../config/database.js';
import { Approval } from '../models/Approval.js';
import { CashAccount } from '../models/CashAccount.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { getNextSequence } from '../models/Counter.js';
import { FinancialYear } from '../models/FinancialYear.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { JournalEntryLine } from '../models/JournalEntryLine.js';
import { Partner } from '../models/Partner.js';
import { PartnerCapitalAccount } from '../models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { PartnerExpenseAccount } from '../models/PartnerExpenseAccount.js';
import { PartnerLoanAccount } from '../models/PartnerLoanAccount.js';
import { Transaction, } from '../models/Transaction.js';
import { AppError } from '../utils/errors.js';
import { formatINR, getFinancialYear } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';
import { notifyUsers, sendPartnerWithdrawalEmail } from './notificationService.js';
async function getSettingsSafe(session) {
    let settings = await CompanySettings.findOne().session(session || null);
    if (!settings) {
        const [created] = await CompanySettings.create([{}], { session: session || undefined });
        settings = created;
    }
    return settings;
}
async function assertFinancialYearOpen(fyLabel, session) {
    const fy = await FinancialYear.findOne({ label: fyLabel }).session(session || null);
    if (fy && fy.status === 'closed') {
        throw new AppError(`Financial year ${fyLabel} is closed. No new transactions can be posted.`, 400, 'FINANCIAL_YEAR_CLOSED');
    }
}
async function resolveAssetAccount(paymentMethod, bankAccountId, cashAccountId, session) {
    if (paymentMethod === 'Cash') {
        const cash = cashAccountId
            ? await CashAccount.findById(cashAccountId).session(session || null)
            : await CashAccount.findOne({ status: 'active' }).sort({ createdAt: 1 }).session(session || null);
        if (!cash || cash.status !== 'active') {
            throw new AppError('Active company cash account not found', 404, 'CASH_ACCOUNT_NOT_FOUND');
        }
        return {
            kind: 'cash',
            cashAccount: cash,
            accountCode: cash.accountCode,
            accountName: cash.accountName,
        };
    }
    if (!bankAccountId) {
        throw new AppError('Bank account is required for Bank, UPI, or Other payment methods', 400, 'BANK_ACCOUNT_REQUIRED');
    }
    const bank = await CompanyBankAccount.findById(bankAccountId).session(session || null);
    if (!bank || bank.status !== 'active') {
        throw new AppError('Active company bank account not found', 404, 'BANK_ACCOUNT_NOT_FOUND');
    }
    return {
        kind: 'bank',
        bankAccount: bank,
        accountCode: bank.accountCode,
        accountName: `${bank.bankName} - ${bank.accountName}`,
    };
}
export async function createBalancedJournalEntry(params, session) {
    const totalDebitPaise = params.lines.reduce((s, l) => s + l.debitPaise, 0);
    const totalCreditPaise = params.lines.reduce((s, l) => s + l.creditPaise, 0);
    if (totalDebitPaise <= 0 || totalDebitPaise !== totalCreditPaise) {
        throw new AppError(`Journal entry is unbalanced: debit=${totalDebitPaise}, credit=${totalCreditPaise}`, 500, 'UNBALANCED_JOURNAL');
    }
    const seq = await getNextSequence(`journal_${params.financialYear}`, session);
    const entryNumber = `JRN-${params.financialYear}-${String(seq).padStart(5, '0')}`;
    const [entry] = await JournalEntry.create([
        {
            entryNumber,
            entryDate: params.entryDate,
            financialYear: params.financialYear,
            transactionId: params.transactionId,
            profitAllocationId: params.profitAllocationId,
            description: params.description,
            totalDebitPaise,
            totalCreditPaise,
            status: 'posted',
            reversesEntryId: params.reversesEntryId,
            createdBy: params.createdBy,
        },
    ], { session: session || undefined });
    const lineDocs = params.lines.map((l, idx) => ({
        journalEntryId: entry._id,
        transactionId: params.transactionId,
        lineNumber: idx + 1,
        accountCode: l.accountCode,
        accountName: l.accountName,
        accountType: l.accountType,
        partnerId: l.partnerId,
        bankAccountId: l.bankAccountId,
        cashAccountId: l.cashAccountId,
        debitPaise: l.debitPaise,
        creditPaise: l.creditPaise,
        narration: l.narration,
        entryDate: params.entryDate,
        financialYear: params.financialYear,
    }));
    await JournalEntryLine.insertMany(lineDocs, { session: session || undefined });
    return entry;
}
async function generateTransactionNumber(fy, session) {
    const seq = await getNextSequence(`txn_${fy}`, session);
    return `TXN-${fy}-${String(seq).padStart(5, '0')}`;
}
async function checkDuplicateReference(referenceNumber, session) {
    if (!referenceNumber || !referenceNumber.trim())
        return;
    const existing = await Transaction.findOne({
        referenceNumber: referenceNumber.trim(),
        approvalStatus: { $in: ['pending', 'approved'] },
    }).session(session || null);
    if (existing) {
        throw new AppError(`Duplicate transaction reference number "${referenceNumber}" (matches ${existing.transactionNumber})`, 409, 'DUPLICATE_REFERENCE');
    }
}
function mapDepositCategoryToType(category) {
    if (category === 'Initial Capital' || category === 'Additional Capital') {
        return 'Capital Contribution';
    }
    if (category === 'Partner Loan') {
        return 'Partner Loan';
    }
    return 'Deposit';
}
function mapWithdrawalCategoryToType(category) {
    if (category === 'Capital Withdrawal')
        return 'Capital Withdrawal';
    if (category === 'Loan Repayment')
        return 'Loan Repayment';
    if (category === 'Expense Reimbursement')
        return 'Expense Reimbursement';
    return 'Withdrawal';
}
async function applyDepositAccounting(txn, partner, actor, session) {
    const asset = await resolveAssetAccount(txn.paymentMethod, txn.bankAccountId, txn.cashAccountId, session);
    const amount = txn.amountPaise;
    const now = txn.transactionDate;
    let partnerAccountCode = '';
    let partnerAccountName = '';
    let partnerAccountType = 'Equity';
    if (txn.category === 'Initial Capital' || txn.category === 'Additional Capital') {
        const cap = await PartnerCapitalAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!cap)
            throw new AppError('Partner capital account not found', 404, 'LEDGER_NOT_FOUND');
        if (txn.category === 'Initial Capital') {
            cap.initialCapitalPaise += amount;
        }
        else {
            cap.additionalCapitalPaise += amount;
        }
        cap.currentBalancePaise += amount;
        cap.lastTransactionAt = now;
        await cap.save({ session: session || undefined });
        partnerAccountCode = cap.accountCode;
        partnerAccountName = `${partner.name} - Capital Account`;
        partnerAccountType = 'Equity';
    }
    else if (txn.category === 'Partner Loan') {
        const loan = await PartnerLoanAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!loan)
            throw new AppError('Partner loan account not found', 404, 'LEDGER_NOT_FOUND');
        loan.totalLoansGivenPaise += amount;
        loan.outstandingLoanPaise += amount;
        loan.lastTransactionAt = now;
        await loan.save({ session: session || undefined });
        partnerAccountCode = loan.accountCode;
        partnerAccountName = `${partner.name} - Partner Loan Account`;
        partnerAccountType = 'Liability';
    }
    else {
        const cur = await PartnerCurrentAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!cur)
            throw new AppError('Partner current account not found', 404, 'LEDGER_NOT_FOUND');
        if (txn.category === 'Temporary Funds') {
            cur.temporaryFundsPaise += amount;
        }
        else {
            cur.otherDepositsPaise += amount;
        }
        cur.currentBalancePaise += amount;
        cur.lastTransactionAt = now;
        await cur.save({ session: session || undefined });
        partnerAccountCode = cur.accountCode;
        partnerAccountName = `${partner.name} - Current Account`;
        partnerAccountType = 'Equity';
    }
    if (asset.kind === 'bank' && asset.bankAccount) {
        asset.bankAccount.currentBalancePaise += amount;
        await asset.bankAccount.save({ session: session || undefined });
        txn.bankAccountId = asset.bankAccount._id;
    }
    else if (asset.kind === 'cash' && asset.cashAccount) {
        asset.cashAccount.currentBalancePaise += amount;
        await asset.cashAccount.save({ session: session || undefined });
        txn.cashAccountId = asset.cashAccount._id;
    }
    const entry = await createBalancedJournalEntry({
        entryDate: txn.transactionDate,
        financialYear: txn.financialYear,
        transactionId: txn._id,
        description: `${txn.transactionNumber} - ${txn.category}: ${txn.description}`,
        createdBy: actor._id,
        lines: [
            {
                accountCode: asset.accountCode,
                accountName: asset.accountName,
                accountType: 'Asset',
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                debitPaise: amount,
                creditPaise: 0,
                narration: `Deposit received from ${partner.name}`,
            },
            {
                accountCode: partnerAccountCode,
                accountName: partnerAccountName,
                accountType: partnerAccountType,
                partnerId: partner._id,
                debitPaise: 0,
                creditPaise: amount,
                narration: `${txn.category} credited to ${partner.name}`,
            },
        ],
    }, session);
    txn.journalEntryId = entry._id;
    // Notify partner via email when withdrawal is posted (non-blocking if SMTP is not configured)
    void sendPartnerWithdrawalEmail({
        partnerEmail: partner.email,
        partnerName: partner.name,
        amountFormatted: formatINR(amount),
        transactionNumber: txn.transactionNumber,
        category: txn.category || txn.type,
        paymentMethod: txn.paymentMethod,
        transactionDate: txn.transactionDate,
        description: txn.description,
    });
}
async function applyWithdrawalAccounting(txn, partner, actor, session) {
    const settings = await getSettingsSafe(session);
    const asset = await resolveAssetAccount(txn.paymentMethod, txn.bankAccountId, txn.cashAccountId, session);
    const amount = txn.amountPaise;
    const availableAssetBalance = asset.kind === 'bank'
        ? asset.bankAccount.currentBalancePaise
        : asset.cashAccount.currentBalancePaise;
    if (!settings.accountingPolicy.allowNegativeCashOrBank && availableAssetBalance < amount) {
        throw new AppError(`Insufficient balance in ${asset.accountName} (Available: ${formatINR(availableAssetBalance)}, Required: ${formatINR(amount)})`, 400, 'INSUFFICIENT_FUNDS');
    }
    let partnerAccountCode = '';
    let partnerAccountName = '';
    let partnerAccountType = 'Equity';
    const now = txn.transactionDate;
    if (txn.category === 'Capital Withdrawal') {
        const cap = await PartnerCapitalAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!cap)
            throw new AppError('Partner capital account not found', 404, 'LEDGER_NOT_FOUND');
        if (!settings.accountingPolicy.allowNegativePartnerCapital && cap.currentBalancePaise < amount) {
            throw new AppError(`Insufficient partner capital balance for ${partner.name} (Available: ${formatINR(cap.currentBalancePaise)})`, 400, 'INSUFFICIENT_CAPITAL');
        }
        cap.capitalWithdrawnPaise += amount;
        cap.currentBalancePaise -= amount;
        cap.lastTransactionAt = now;
        await cap.save({ session: session || undefined });
        partnerAccountCode = cap.accountCode;
        partnerAccountName = `${partner.name} - Capital Account`;
        partnerAccountType = 'Equity';
    }
    else if (txn.category === 'Loan Repayment') {
        const loan = await PartnerLoanAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!loan)
            throw new AppError('Partner loan account not found', 404, 'LEDGER_NOT_FOUND');
        if (loan.outstandingLoanPaise < amount) {
            throw new AppError(`Repayment exceeds outstanding loan for ${partner.name} (Outstanding: ${formatINR(loan.outstandingLoanPaise)})`, 400, 'LOAN_OVER_REPAYMENT');
        }
        loan.totalLoanRepaidPaise += amount;
        loan.outstandingLoanPaise -= amount;
        loan.lastTransactionAt = now;
        await loan.save({ session: session || undefined });
        partnerAccountCode = loan.accountCode;
        partnerAccountName = `${partner.name} - Partner Loan Account`;
        partnerAccountType = 'Liability';
    }
    else if (txn.category === 'Expense Reimbursement') {
        const exp = await PartnerExpenseAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!exp)
            throw new AppError('Partner expense account not found', 404, 'LEDGER_NOT_FOUND');
        exp.totalClaimsApprovedPaise += amount;
        exp.totalReimbursedPaise += amount;
        exp.lastTransactionAt = now;
        await exp.save({ session: session || undefined });
        partnerAccountCode = exp.accountCode;
        partnerAccountName = `${partner.name} - Expense Reimbursement Account`;
        partnerAccountType = 'Expense';
    }
    else {
        const cur = await PartnerCurrentAccount.findOne({ partnerId: partner._id }).session(session || null);
        if (!cur)
            throw new AppError('Partner current account not found', 404, 'LEDGER_NOT_FOUND');
        if (txn.category === 'Personal Drawing') {
            cur.personalDrawingsPaise += amount;
        }
        else {
            cur.otherWithdrawalsPaise += amount;
        }
        cur.currentBalancePaise -= amount;
        cur.lastTransactionAt = now;
        await cur.save({ session: session || undefined });
        partnerAccountCode = cur.accountCode;
        partnerAccountName = `${partner.name} - Current / Drawing Account`;
        partnerAccountType = 'Equity';
    }
    if (asset.kind === 'bank' && asset.bankAccount) {
        asset.bankAccount.currentBalancePaise -= amount;
        await asset.bankAccount.save({ session: session || undefined });
        txn.bankAccountId = asset.bankAccount._id;
    }
    else if (asset.kind === 'cash' && asset.cashAccount) {
        asset.cashAccount.currentBalancePaise -= amount;
        await asset.cashAccount.save({ session: session || undefined });
        txn.cashAccountId = asset.cashAccount._id;
    }
    const entry = await createBalancedJournalEntry({
        entryDate: txn.transactionDate,
        financialYear: txn.financialYear,
        transactionId: txn._id,
        description: `${txn.transactionNumber} - ${txn.category}: ${txn.description}`,
        createdBy: actor._id,
        lines: [
            {
                accountCode: partnerAccountCode,
                accountName: partnerAccountName,
                accountType: partnerAccountType,
                partnerId: partner._id,
                debitPaise: amount,
                creditPaise: 0,
                narration: `${txn.category} for ${partner.name}`,
            },
            {
                accountCode: asset.accountCode,
                accountName: asset.accountName,
                accountType: 'Asset',
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                debitPaise: 0,
                creditPaise: amount,
                narration: `Withdrawal disbursed to ${partner.name}`,
            },
        ],
    }, session);
    txn.journalEntryId = entry._id;
    // Notify partner via email when withdrawal is posted (non-blocking if SMTP is not configured)
    void sendPartnerWithdrawalEmail({
        partnerEmail: partner.email,
        partnerName: partner.name,
        amountFormatted: formatINR(amount),
        transactionNumber: txn.transactionNumber,
        category: txn.category || txn.type,
        paymentMethod: txn.paymentMethod,
        transactionDate: txn.transactionDate,
        description: txn.description,
    });
}
export async function postDepositTransaction(input, actor, meta = {}) {
    if (input.idempotencyKey) {
        const existing = await Transaction.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing)
            return existing;
    }
    return runInTransaction(async (session) => {
        const partner = await Partner.findById(input.partnerId).session(session || null);
        if (!partner)
            throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
        await checkDuplicateReference(input.referenceNumber, session);
        const depositDate = new Date(input.depositDate);
        const financialYear = getFinancialYear(depositDate);
        await assertFinancialYearOpen(financialYear, session);
        const settings = await getSettingsSafe(session);
        const requiresApproval = settings.accountingPolicy.requireDepositApproval;
        const asset = await resolveAssetAccount(input.paymentMethod, input.bankAccountId, input.cashAccountId, session);
        const transactionNumber = await generateTransactionNumber(financialYear, session);
        const txnType = mapDepositCategoryToType(input.category);
        const [txn] = await Transaction.create([
            {
                transactionNumber,
                idempotencyKey: input.idempotencyKey,
                direction: 'inflow',
                type: txnType,
                category: input.category,
                partnerId: partner._id,
                amountPaise: input.amountPaise,
                transactionDate: depositDate,
                financialYear,
                paymentMethod: input.paymentMethod,
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                referenceNumber: input.referenceNumber?.trim() || undefined,
                description: input.description,
                notes: input.notes,
                attachmentDocumentId: input.attachmentDocumentId,
                requiresApproval,
                approvalStatus: requiresApproval ? 'pending' : 'approved',
                createdBy: actor._id,
                approvedBy: requiresApproval ? undefined : actor._id,
                approvedAt: requiresApproval ? undefined : new Date(),
            },
        ], { session: session || undefined });
        if (requiresApproval) {
            await Approval.create([
                {
                    entityType: 'Transaction',
                    entityId: txn._id,
                    actionType: `Deposit (${input.category})`,
                    partnerId: partner._id,
                    amountPaise: input.amountPaise,
                    summary: `${partner.name} deposit of ${formatINR(input.amountPaise)} (${input.category})`,
                    status: 'pending',
                    requestedBy: actor._id,
                },
            ], { session: session || undefined });
        }
        else {
            await applyDepositAccounting(txn, partner, actor, session);
            await txn.save({ session: session || undefined });
        }
        await recordAuditLog({
            module: 'deposits',
            action: 'create',
            entityType: 'Transaction',
            entityId: txn._id,
            entityRef: txn.transactionNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                partnerId: partner._id,
                partnerName: partner.name,
                amountPaise: txn.amountPaise,
                category: txn.category,
                approvalStatus: txn.approvalStatus,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        await notifyUsers({
            type: 'deposit_recorded',
            title: `Deposit Recorded: ${formatINR(txn.amountPaise)}`,
            message: `${partner.name} deposited ${formatINR(txn.amountPaise)} under ${txn.category} (${txn.transactionNumber}).`,
            entityType: 'Transaction',
            entityId: txn._id,
            excludeUserId: actor._id,
            session,
        });
        return txn;
    });
}
export async function createWithdrawalRequest(input, actor, meta = {}) {
    if (input.idempotencyKey) {
        const existing = await Transaction.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing)
            return existing;
    }
    return runInTransaction(async (session) => {
        const partner = await Partner.findById(input.partnerId).session(session || null);
        if (!partner)
            throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
        await checkDuplicateReference(input.referenceNumber, session);
        const withdrawalDate = new Date(input.withdrawalDate);
        const financialYear = getFinancialYear(withdrawalDate);
        await assertFinancialYearOpen(financialYear, session);
        const settings = await getSettingsSafe(session);
        const asset = await resolveAssetAccount(input.paymentMethod, input.bankAccountId, input.cashAccountId, session);
        // Pre-validate balances even before approval so invalid withdrawals are caught early
        const availableAssetBalance = asset.kind === 'bank'
            ? asset.bankAccount.currentBalancePaise
            : asset.cashAccount.currentBalancePaise;
        if (!settings.accountingPolicy.allowNegativeCashOrBank && availableAssetBalance < input.amountPaise) {
            throw new AppError(`Insufficient funds in ${asset.accountName} (Available: ${formatINR(availableAssetBalance)})`, 400, 'INSUFFICIENT_FUNDS');
        }
        if (input.category === 'Loan Repayment') {
            const loan = await PartnerLoanAccount.findOne({ partnerId: partner._id }).session(session || null);
            if (!loan || loan.outstandingLoanPaise < input.amountPaise) {
                throw new AppError(`Loan repayment exceeds outstanding loan (${formatINR(loan?.outstandingLoanPaise || 0)})`, 400, 'LOAN_OVER_REPAYMENT');
            }
        }
        if (input.category === 'Capital Withdrawal' && !settings.accountingPolicy.allowNegativePartnerCapital) {
            const cap = await PartnerCapitalAccount.findOne({ partnerId: partner._id }).session(session || null);
            if (!cap || cap.currentBalancePaise < input.amountPaise) {
                throw new AppError(`Capital withdrawal exceeds partner capital balance (${formatINR(cap?.currentBalancePaise || 0)})`, 400, 'INSUFFICIENT_CAPITAL');
            }
        }
        const mustApprove = settings.accountingPolicy.requireWithdrawalApproval &&
            input.amountPaise >= settings.accountingPolicy.withdrawalApprovalThresholdPaise;
        const autoApprove = (!mustApprove || input.autoApproveIfPermitted) && actor.canApprove;
        const transactionNumber = await generateTransactionNumber(financialYear, session);
        const txnType = mapWithdrawalCategoryToType(input.category);
        const [txn] = await Transaction.create([
            {
                transactionNumber,
                idempotencyKey: input.idempotencyKey,
                direction: 'outflow',
                type: txnType,
                category: input.category,
                partnerId: partner._id,
                amountPaise: input.amountPaise,
                transactionDate: withdrawalDate,
                financialYear,
                paymentMethod: input.paymentMethod,
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                referenceNumber: input.referenceNumber?.trim() || undefined,
                description: input.description,
                notes: input.notes,
                attachmentDocumentId: input.attachmentDocumentId,
                requiresApproval: mustApprove,
                approvalStatus: autoApprove ? 'approved' : 'pending',
                createdBy: actor._id,
                approvedBy: autoApprove ? actor._id : undefined,
                approvedAt: autoApprove ? new Date() : undefined,
            },
        ], { session: session || undefined });
        if (autoApprove) {
            await applyWithdrawalAccounting(txn, partner, actor, session);
            await txn.save({ session: session || undefined });
        }
        else {
            await Approval.create([
                {
                    entityType: 'Transaction',
                    entityId: txn._id,
                    actionType: `Withdrawal (${input.category})`,
                    partnerId: partner._id,
                    amountPaise: input.amountPaise,
                    summary: `${partner.name} withdrawal request of ${formatINR(input.amountPaise)} (${input.category})`,
                    status: 'pending',
                    requestedBy: actor._id,
                },
            ], { session: session || undefined });
            await notifyUsers({
                type: 'withdrawal_requested',
                title: `Withdrawal Approval Required: ${formatINR(txn.amountPaise)}`,
                message: `${actor.name} submitted a ${input.category} request of ${formatINR(txn.amountPaise)} for ${partner.name}.`,
                entityType: 'Transaction',
                entityId: txn._id,
                roles: ['Super Admin'],
                excludeUserId: actor._id,
                session,
            });
        }
        await recordAuditLog({
            module: 'withdrawals',
            action: 'create',
            entityType: 'Transaction',
            entityId: txn._id,
            entityRef: txn.transactionNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                partnerId: partner._id,
                partnerName: partner.name,
                amountPaise: txn.amountPaise,
                category: txn.category,
                approvalStatus: txn.approvalStatus,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return txn;
    });
}
export async function reviewTransactionApproval(transactionId, decision, reasonOrNotes, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const txn = await Transaction.findById(transactionId).session(session || null);
        if (!txn)
            throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
        if (txn.approvalStatus !== 'pending') {
            throw new AppError(`Transaction ${txn.transactionNumber} is already ${txn.approvalStatus}`, 400, 'INVALID_APPROVAL_STATE');
        }
        const partner = txn.partnerId
            ? await Partner.findById(txn.partnerId).session(session || null)
            : null;
        if (decision === 'approve') {
            await assertFinancialYearOpen(txn.financialYear, session);
            if (txn.direction === 'inflow' && partner) {
                await applyDepositAccounting(txn, partner, actor, session);
            }
            else if (txn.direction === 'outflow' && partner) {
                await applyWithdrawalAccounting(txn, partner, actor, session);
            }
            else {
                throw new AppError('Unsupported transaction for approval posting', 400, 'UNSUPPORTED_APPROVAL');
            }
            txn.approvalStatus = 'approved';
            txn.approvedBy = actor._id;
            txn.approvedAt = new Date();
            await txn.save({ session: session || undefined });
            await Approval.findOneAndUpdate({ entityType: 'Transaction', entityId: txn._id, status: 'pending' }, {
                status: 'approved',
                reviewedBy: actor._id,
                reviewedAt: new Date(),
                reviewNotes: reasonOrNotes,
            }, { session: session || undefined });
            await recordAuditLog({
                module: txn.direction === 'inflow' ? 'deposits' : 'withdrawals',
                action: 'approve',
                entityType: 'Transaction',
                entityId: txn._id,
                entityRef: txn.transactionNumber,
                actorId: actor._id,
                actorName: actor.name,
                actorRole: actor.role,
                previousValues: { approvalStatus: 'pending' },
                updatedValues: { approvalStatus: 'approved', journalEntryId: txn.journalEntryId },
                reason: reasonOrNotes,
                ipAddress: meta.ip,
                userAgent: meta.userAgent,
                session,
            });
            await notifyUsers({
                type: 'withdrawal_approved',
                title: `Transaction Approved: ${txn.transactionNumber}`,
                message: `${txn.category || txn.type} of ${formatINR(txn.amountPaise)} for ${partner?.name || 'Company'} was approved by ${actor.name}.`,
                entityType: 'Transaction',
                entityId: txn._id,
                userIds: [txn.createdBy],
                session,
            });
        }
        else {
            if (!reasonOrNotes || reasonOrNotes.trim().length < 3) {
                throw new AppError('Rejection reason is required', 400, 'REJECTION_REASON_REQUIRED');
            }
            txn.approvalStatus = 'rejected';
            txn.rejectedBy = actor._id;
            txn.rejectedAt = new Date();
            txn.rejectionReason = reasonOrNotes.trim();
            await txn.save({ session: session || undefined });
            await Approval.findOneAndUpdate({ entityType: 'Transaction', entityId: txn._id, status: 'pending' }, {
                status: 'rejected',
                reviewedBy: actor._id,
                reviewedAt: new Date(),
                reviewNotes: reasonOrNotes.trim(),
            }, { session: session || undefined });
            await recordAuditLog({
                module: txn.direction === 'inflow' ? 'deposits' : 'withdrawals',
                action: 'reject',
                entityType: 'Transaction',
                entityId: txn._id,
                entityRef: txn.transactionNumber,
                actorId: actor._id,
                actorName: actor.name,
                actorRole: actor.role,
                previousValues: { approvalStatus: 'pending' },
                updatedValues: { approvalStatus: 'rejected', rejectionReason: txn.rejectionReason },
                reason: reasonOrNotes.trim(),
                ipAddress: meta.ip,
                userAgent: meta.userAgent,
                session,
            });
            await notifyUsers({
                type: 'withdrawal_rejected',
                title: `Transaction Rejected: ${txn.transactionNumber}`,
                message: `${txn.category || txn.type} of ${formatINR(txn.amountPaise)} was rejected by ${actor.name}. Reason: ${txn.rejectionReason}`,
                entityType: 'Transaction',
                entityId: txn._id,
                userIds: [txn.createdBy],
                session,
            });
        }
        return txn;
    });
}
export async function postInternalTransfer(input, actor, meta = {}) {
    if (input.idempotencyKey) {
        const existing = await Transaction.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing)
            return existing;
    }
    return runInTransaction(async (session) => {
        await checkDuplicateReference(input.referenceNumber, session);
        const transferDate = new Date(input.transferDate);
        const financialYear = getFinancialYear(transferDate);
        await assertFinancialYearOpen(financialYear, session);
        const settings = await getSettingsSafe(session);
        let sourceCode = '';
        let sourceName = '';
        let targetCode = '';
        let targetName = '';
        let sourceBankId;
        let sourceCashId;
        let targetBankId;
        let targetCashId;
        if (input.transferType === 'Bank Transfer') {
            if (!input.sourceBankAccountId || !input.targetBankAccountId) {
                throw new AppError('Source and target bank accounts are required', 400, 'BANK_REQUIRED');
            }
            if (input.sourceBankAccountId === input.targetBankAccountId) {
                throw new AppError('Source and target bank accounts must differ', 400, 'SAME_ACCOUNT');
            }
            const src = await CompanyBankAccount.findById(input.sourceBankAccountId).session(session || null);
            const tgt = await CompanyBankAccount.findById(input.targetBankAccountId).session(session || null);
            if (!src || !tgt)
                throw new AppError('Bank account not found', 404, 'BANK_NOT_FOUND');
            if (!settings.accountingPolicy.allowNegativeCashOrBank && src.currentBalancePaise < input.amountPaise) {
                throw new AppError('Insufficient balance in source bank account', 400, 'INSUFFICIENT_FUNDS');
            }
            src.currentBalancePaise -= input.amountPaise;
            tgt.currentBalancePaise += input.amountPaise;
            await src.save({ session: session || undefined });
            await tgt.save({ session: session || undefined });
            sourceCode = src.accountCode;
            sourceName = `${src.bankName} - ${src.accountName}`;
            targetCode = tgt.accountCode;
            targetName = `${tgt.bankName} - ${tgt.accountName}`;
            sourceBankId = src._id;
            targetBankId = tgt._id;
        }
        else if (input.transferType === 'Cash Deposit') {
            const cash = input.sourceCashAccountId
                ? await CashAccount.findById(input.sourceCashAccountId).session(session || null)
                : await CashAccount.findOne({ status: 'active' }).session(session || null);
            const bank = await CompanyBankAccount.findById(input.targetBankAccountId).session(session || null);
            if (!cash || !bank)
                throw new AppError('Cash or target bank account not found', 404, 'ACCOUNT_NOT_FOUND');
            if (!settings.accountingPolicy.allowNegativeCashOrBank && cash.currentBalancePaise < input.amountPaise) {
                throw new AppError('Insufficient balance in cash account', 400, 'INSUFFICIENT_FUNDS');
            }
            cash.currentBalancePaise -= input.amountPaise;
            bank.currentBalancePaise += input.amountPaise;
            await cash.save({ session: session || undefined });
            await bank.save({ session: session || undefined });
            sourceCode = cash.accountCode;
            sourceName = cash.accountName;
            targetCode = bank.accountCode;
            targetName = `${bank.bankName} - ${bank.accountName}`;
            sourceCashId = cash._id;
            targetBankId = bank._id;
        }
        else {
            const bank = await CompanyBankAccount.findById(input.sourceBankAccountId).session(session || null);
            const cash = input.targetCashAccountId
                ? await CashAccount.findById(input.targetCashAccountId).session(session || null)
                : await CashAccount.findOne({ status: 'active' }).session(session || null);
            if (!bank || !cash)
                throw new AppError('Source bank or cash account not found', 404, 'ACCOUNT_NOT_FOUND');
            if (!settings.accountingPolicy.allowNegativeCashOrBank && bank.currentBalancePaise < input.amountPaise) {
                throw new AppError('Insufficient balance in source bank account', 400, 'INSUFFICIENT_FUNDS');
            }
            bank.currentBalancePaise -= input.amountPaise;
            cash.currentBalancePaise += input.amountPaise;
            await bank.save({ session: session || undefined });
            await cash.save({ session: session || undefined });
            sourceCode = bank.accountCode;
            sourceName = `${bank.bankName} - ${bank.accountName}`;
            targetCode = cash.accountCode;
            targetName = cash.accountName;
            sourceBankId = bank._id;
            targetCashId = cash._id;
        }
        const transactionNumber = await generateTransactionNumber(financialYear, session);
        const [txn] = await Transaction.create([
            {
                transactionNumber,
                idempotencyKey: input.idempotencyKey,
                direction: 'transfer',
                type: input.transferType,
                category: input.transferType,
                amountPaise: input.amountPaise,
                transactionDate: transferDate,
                financialYear,
                paymentMethod: input.transferType === 'Cash Deposit' ? 'Cash' : 'Bank',
                bankAccountId: sourceBankId,
                cashAccountId: sourceCashId,
                targetBankAccountId: targetBankId,
                targetCashAccountId: targetCashId,
                referenceNumber: input.referenceNumber?.trim() || undefined,
                description: input.description,
                notes: input.notes,
                approvalStatus: 'approved',
                requiresApproval: false,
                createdBy: actor._id,
                approvedBy: actor._id,
                approvedAt: new Date(),
            },
        ], { session: session || undefined });
        const entry = await createBalancedJournalEntry({
            entryDate: transferDate,
            financialYear,
            transactionId: txn._id,
            description: `${transactionNumber} - ${input.transferType}: ${input.description}`,
            createdBy: actor._id,
            lines: [
                {
                    accountCode: targetCode,
                    accountName: targetName,
                    accountType: 'Asset',
                    bankAccountId: targetBankId,
                    cashAccountId: targetCashId,
                    debitPaise: input.amountPaise,
                    creditPaise: 0,
                    narration: `Transfer in (${input.transferType})`,
                },
                {
                    accountCode: sourceCode,
                    accountName: sourceName,
                    accountType: 'Asset',
                    bankAccountId: sourceBankId,
                    cashAccountId: sourceCashId,
                    debitPaise: 0,
                    creditPaise: input.amountPaise,
                    narration: `Transfer out (${input.transferType})`,
                },
            ],
        }, session);
        txn.journalEntryId = entry._id;
        await txn.save({ session: session || undefined });
        await recordAuditLog({
            module: 'banking',
            action: 'create',
            entityType: 'Transaction',
            entityId: txn._id,
            entityRef: txn.transactionNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                transferType: input.transferType,
                amountPaise: input.amountPaise,
                sourceCode,
                targetCode,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return txn;
    });
}
export async function updatePendingTransaction(transactionId, updates, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const txn = await Transaction.findById(transactionId).session(session || null);
        if (!txn)
            throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
        if (txn.approvalStatus !== 'pending') {
            throw new AppError('Posted or finalized transactions cannot be edited directly. Create a reversal entry instead.', 400, 'IMMUTABLE_POSTED_TRANSACTION');
        }
        const previousValues = {
            amountPaise: txn.amountPaise,
            transactionDate: txn.transactionDate,
            paymentMethod: txn.paymentMethod,
            referenceNumber: txn.referenceNumber,
            description: txn.description,
            notes: txn.notes,
        };
        if (updates.referenceNumber && updates.referenceNumber !== txn.referenceNumber) {
            await checkDuplicateReference(updates.referenceNumber, session);
            txn.referenceNumber = updates.referenceNumber.trim();
        }
        if (updates.amountPaise !== undefined)
            txn.amountPaise = updates.amountPaise;
        if (updates.transactionDate !== undefined) {
            txn.transactionDate = new Date(updates.transactionDate);
            txn.financialYear = getFinancialYear(txn.transactionDate);
        }
        if (updates.paymentMethod !== undefined)
            txn.paymentMethod = updates.paymentMethod;
        if (updates.bankAccountId !== undefined) {
            txn.bankAccountId = new mongoose.Types.ObjectId(updates.bankAccountId);
        }
        if (updates.cashAccountId !== undefined) {
            txn.cashAccountId = new mongoose.Types.ObjectId(updates.cashAccountId);
        }
        if (updates.description !== undefined)
            txn.description = updates.description;
        if (updates.notes !== undefined)
            txn.notes = updates.notes;
        await txn.save({ session: session || undefined });
        await Approval.findOneAndUpdate({ entityType: 'Transaction', entityId: txn._id, status: 'pending' }, { amountPaise: txn.amountPaise }, { session: session || undefined });
        await recordAuditLog({
            module: 'transactions',
            action: 'update',
            entityType: 'Transaction',
            entityId: txn._id,
            entityRef: txn.transactionNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            previousValues,
            updatedValues: {
                amountPaise: txn.amountPaise,
                transactionDate: txn.transactionDate,
                paymentMethod: txn.paymentMethod,
                referenceNumber: txn.referenceNumber,
                description: txn.description,
                notes: txn.notes,
            },
            reason: updates.reason,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        await notifyUsers({
            type: 'transaction_edited',
            title: `Pending Transaction Edited: ${txn.transactionNumber}`,
            message: `${actor.name} updated ${txn.transactionNumber}. Reason: ${updates.reason}`,
            entityType: 'Transaction',
            entityId: txn._id,
            excludeUserId: actor._id,
            session,
        });
        return txn;
    });
}
export async function reversePostedTransaction(transactionId, reason, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const orig = await Transaction.findById(transactionId).session(session || null);
        if (!orig)
            throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
        if (orig.approvalStatus !== 'approved') {
            throw new AppError(`Only approved posted transactions can be reversed (current status: ${orig.approvalStatus})`, 400, 'CANNOT_REVERSE');
        }
        if (orig.type === 'Reversal') {
            throw new AppError('A reversal transaction cannot be reversed again', 400, 'ALREADY_REVERSAL');
        }
        await assertFinancialYearOpen(orig.financialYear, session);
        if (!orig.journalEntryId) {
            throw new AppError('Original journal entry missing; cannot reverse safely', 500, 'JOURNAL_MISSING');
        }
        const origJournal = await JournalEntry.findById(orig.journalEntryId).session(session || null);
        const origLines = await JournalEntryLine.find({ journalEntryId: orig.journalEntryId })
            .sort({ lineNumber: 1 })
            .session(session || null);
        if (!origJournal || origLines.length === 0) {
            throw new AppError('Original journal entry lines not found', 500, 'JOURNAL_LINES_MISSING');
        }
        const amount = orig.amountPaise;
        // Reverse sub-ledger and cash/bank balances based on original transaction type
        if (orig.direction === 'inflow' && orig.partnerId) {
            if (orig.category === 'Initial Capital' || orig.category === 'Additional Capital') {
                const cap = await PartnerCapitalAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (cap) {
                    if (orig.category === 'Initial Capital')
                        cap.initialCapitalPaise -= amount;
                    else
                        cap.additionalCapitalPaise -= amount;
                    cap.currentBalancePaise -= amount;
                    await cap.save({ session: session || undefined });
                }
            }
            else if (orig.category === 'Partner Loan') {
                const loan = await PartnerLoanAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (loan) {
                    loan.totalLoansGivenPaise -= amount;
                    loan.outstandingLoanPaise -= amount;
                    await loan.save({ session: session || undefined });
                }
            }
            else {
                const cur = await PartnerCurrentAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (cur) {
                    if (orig.category === 'Temporary Funds')
                        cur.temporaryFundsPaise -= amount;
                    else
                        cur.otherDepositsPaise -= amount;
                    cur.currentBalancePaise -= amount;
                    await cur.save({ session: session || undefined });
                }
            }
            if (orig.bankAccountId) {
                await CompanyBankAccount.findByIdAndUpdate(orig.bankAccountId, { $inc: { currentBalancePaise: -amount } }, { session: session || undefined });
            }
            else if (orig.cashAccountId) {
                await CashAccount.findByIdAndUpdate(orig.cashAccountId, { $inc: { currentBalancePaise: -amount } }, { session: session || undefined });
            }
        }
        else if (orig.direction === 'outflow' && orig.partnerId) {
            if (orig.category === 'Capital Withdrawal') {
                const cap = await PartnerCapitalAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (cap) {
                    cap.capitalWithdrawnPaise -= amount;
                    cap.currentBalancePaise += amount;
                    await cap.save({ session: session || undefined });
                }
            }
            else if (orig.category === 'Loan Repayment') {
                const loan = await PartnerLoanAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (loan) {
                    loan.totalLoanRepaidPaise -= amount;
                    loan.outstandingLoanPaise += amount;
                    await loan.save({ session: session || undefined });
                }
            }
            else if (orig.category === 'Expense Reimbursement') {
                const exp = await PartnerExpenseAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (exp) {
                    exp.totalClaimsApprovedPaise -= amount;
                    exp.totalReimbursedPaise -= amount;
                    await exp.save({ session: session || undefined });
                }
            }
            else {
                const cur = await PartnerCurrentAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
                if (cur) {
                    if (orig.category === 'Personal Drawing')
                        cur.personalDrawingsPaise -= amount;
                    else
                        cur.otherWithdrawalsPaise -= amount;
                    cur.currentBalancePaise += amount;
                    await cur.save({ session: session || undefined });
                }
            }
            if (orig.bankAccountId) {
                await CompanyBankAccount.findByIdAndUpdate(orig.bankAccountId, { $inc: { currentBalancePaise: amount } }, { session: session || undefined });
            }
            else if (orig.cashAccountId) {
                await CashAccount.findByIdAndUpdate(orig.cashAccountId, { $inc: { currentBalancePaise: amount } }, { session: session || undefined });
            }
        }
        else if (orig.direction === 'transfer') {
            if (orig.bankAccountId) {
                await CompanyBankAccount.findByIdAndUpdate(orig.bankAccountId, { $inc: { currentBalancePaise: amount } }, { session: session || undefined });
            }
            if (orig.cashAccountId) {
                await CashAccount.findByIdAndUpdate(orig.cashAccountId, { $inc: { currentBalancePaise: amount } }, { session: session || undefined });
            }
            if (orig.targetBankAccountId) {
                await CompanyBankAccount.findByIdAndUpdate(orig.targetBankAccountId, { $inc: { currentBalancePaise: -amount } }, { session: session || undefined });
            }
            if (orig.targetCashAccountId) {
                await CashAccount.findByIdAndUpdate(orig.targetCashAccountId, { $inc: { currentBalancePaise: -amount } }, { session: session || undefined });
            }
        }
        else if (orig.direction === 'allocation' && orig.partnerId) {
            const cur = await PartnerCurrentAccount.findOne({ partnerId: orig.partnerId }).session(session || null);
            if (cur) {
                if (orig.type === 'Profit Allocation') {
                    cur.profitAllocatedPaise -= amount;
                    cur.currentBalancePaise -= amount;
                }
                else if (orig.type === 'Loss Allocation') {
                    cur.lossAllocatedPaise -= amount;
                    cur.currentBalancePaise += amount;
                }
                await cur.save({ session: session || undefined });
            }
        }
        const revNumber = await generateTransactionNumber(orig.financialYear, session);
        const [reversalTxn] = await Transaction.create([
            {
                transactionNumber: revNumber,
                direction: orig.direction,
                type: 'Reversal',
                category: `Reversal of ${orig.category || orig.type}`,
                partnerId: orig.partnerId,
                amountPaise: orig.amountPaise,
                transactionDate: new Date(),
                financialYear: orig.financialYear,
                paymentMethod: orig.paymentMethod,
                bankAccountId: orig.bankAccountId,
                cashAccountId: orig.cashAccountId,
                targetBankAccountId: orig.targetBankAccountId,
                targetCashAccountId: orig.targetCashAccountId,
                description: `Reversal of ${orig.transactionNumber}: ${reason}`,
                notes: orig.notes,
                approvalStatus: 'approved',
                requiresApproval: false,
                reversesTransactionId: orig._id,
                reversalReason: reason,
                createdBy: actor._id,
                approvedBy: actor._id,
                approvedAt: new Date(),
            },
        ], { session: session || undefined });
        // Inverse journal lines (swap debit and credit)
        const revEntry = await createBalancedJournalEntry({
            entryDate: new Date(),
            financialYear: orig.financialYear,
            transactionId: reversalTxn._id,
            description: `REVERSAL of ${origJournal.entryNumber} (${orig.transactionNumber}): ${reason}`,
            createdBy: actor._id,
            reversesEntryId: origJournal._id,
            lines: origLines.map((line) => ({
                accountCode: line.accountCode,
                accountName: line.accountName,
                accountType: line.accountType,
                partnerId: line.partnerId,
                bankAccountId: line.bankAccountId,
                cashAccountId: line.cashAccountId,
                debitPaise: line.creditPaise,
                creditPaise: line.debitPaise,
                narration: `Reversal: ${line.narration || orig.description}`,
            })),
        }, session);
        reversalTxn.journalEntryId = revEntry._id;
        await reversalTxn.save({ session: session || undefined });
        orig.approvalStatus = 'reversed';
        orig.reversedByTransactionId = reversalTxn._id;
        orig.reversalReason = reason;
        await orig.save({ session: session || undefined });
        origJournal.status = 'reversed';
        origJournal.reversedByEntryId = revEntry._id;
        await origJournal.save({ session: session || undefined });
        await recordAuditLog({
            module: 'transactions',
            action: 'reverse',
            entityType: 'Transaction',
            entityId: orig._id,
            entityRef: orig.transactionNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            previousValues: { approvalStatus: 'approved' },
            updatedValues: {
                approvalStatus: 'reversed',
                reversedByTransactionId: reversalTxn._id,
                reversalTransactionNumber: reversalTxn.transactionNumber,
            },
            reason,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        await notifyUsers({
            type: 'transaction_reversed',
            title: `Transaction Reversed: ${orig.transactionNumber}`,
            message: `${actor.name} reversed ${orig.transactionNumber} (${formatINR(orig.amountPaise)}) via ${reversalTxn.transactionNumber}. Reason: ${reason}`,
            entityType: 'Transaction',
            entityId: reversalTxn._id,
            excludeUserId: actor._id,
            session,
        });
        return { original: orig, reversal: reversalTxn };
    });
}
export async function getPartnerLedgerData(partnerId, options = {}) {
    const partner = await Partner.findById(partnerId).lean();
    if (!partner)
        throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    const [capital, current, loan, expense] = await Promise.all([
        PartnerCapitalAccount.findOne({ partnerId: partner._id }).lean(),
        PartnerCurrentAccount.findOne({ partnerId: partner._id }).lean(),
        PartnerLoanAccount.findOne({ partnerId: partner._id }).lean(),
        PartnerExpenseAccount.findOne({ partnerId: partner._id }).lean(),
    ]);
    const baseFilter = {
        partnerId: partner._id,
        approvalStatus: { $in: ['approved', 'reversed'] },
    };
    if (options.financialYear)
        baseFilter.financialYear = options.financialYear;
    const allLines = await JournalEntryLine.find({
        partnerId: partner._id,
        ...(options.financialYear ? { financialYear: options.financialYear } : {}),
    })
        .populate('journalEntryId', 'entryNumber description status')
        .populate('transactionId', 'transactionNumber type category paymentMethod referenceNumber approvalStatus')
        .sort({ entryDate: 1, createdAt: 1 })
        .lean();
    const start = options.startDate ? new Date(options.startDate) : null;
    const end = options.endDate ? new Date(options.endDate) : null;
    if (end)
        end.setUTCHours(23, 59, 59, 999);
    let openingCapitalPaise = capital?.openingBalancePaise || 0;
    let openingLoanPaise = 0;
    let openingCurrentPaise = current?.openingBalancePaise || 0;
    const filteredEntries = [];
    let runCap = openingCapitalPaise;
    let runLoan = openingLoanPaise;
    let runCur = openingCurrentPaise;
    for (const line of allLines) {
        const netPartnerEffect = line.creditPaise - line.debitPaise;
        const isCap = line.accountCode.startsWith('CAP-');
        const isLoan = line.accountCode.startsWith('LOAN-');
        const isCur = line.accountCode.startsWith('CUR-');
        if (start && line.entryDate < start) {
            if (isCap)
                openingCapitalPaise += netPartnerEffect;
            if (isLoan)
                openingLoanPaise += netPartnerEffect;
            if (isCur)
                openingCurrentPaise += netPartnerEffect;
            if (isCap)
                runCap += netPartnerEffect;
            if (isLoan)
                runLoan += netPartnerEffect;
            if (isCur)
                runCur += netPartnerEffect;
            continue;
        }
        if (end && line.entryDate > end)
            continue;
        if (isCap)
            runCap += netPartnerEffect;
        if (isLoan)
            runLoan += netPartnerEffect;
        if (isCur)
            runCur += netPartnerEffect;
        const jrn = line.journalEntryId;
        const txn = line.transactionId;
        filteredEntries.push({
            _id: String(line._id),
            entryDate: line.entryDate,
            entryNumber: jrn?.entryNumber || '-',
            transactionNumber: txn?.transactionNumber || '-',
            transactionType: txn?.type || 'Allocation',
            category: txn?.category || line.accountName,
            accountCode: line.accountCode,
            accountName: line.accountName,
            creditPaise: line.creditPaise,
            debitPaise: line.debitPaise,
            runningCapitalPaise: runCap,
            runningLoanPaise: runLoan,
            runningCurrentPaise: runCur,
            narration: line.narration || '',
            status: txn?.approvalStatus || jrn?.status || 'posted',
        });
    }
    return {
        partner,
        accounts: { capital, current, loan, expense },
        summary: {
            openingCapitalPaise,
            initialCapitalPaise: capital?.initialCapitalPaise || 0,
            additionalCapitalPaise: capital?.additionalCapitalPaise || 0,
            totalCapitalContributionsPaise: (capital?.initialCapitalPaise || 0) + (capital?.additionalCapitalPaise || 0),
            capitalWithdrawnPaise: capital?.capitalWithdrawnPaise || 0,
            closingCapitalBalancePaise: capital?.currentBalancePaise || 0,
            partnerLoansGivenPaise: loan?.totalLoansGivenPaise || 0,
            loanRepaymentsPaise: loan?.totalLoanRepaidPaise || 0,
            outstandingLoanBalancePaise: loan?.outstandingLoanPaise || 0,
            personalDrawingsPaise: current?.personalDrawingsPaise || 0,
            temporaryFundsPaise: current?.temporaryFundsPaise || 0,
            expenseReimbursementsPaise: expense?.totalReimbursedPaise || 0,
            profitAllocationsPaise: current?.profitAllocatedPaise || 0,
            lossAllocationsPaise: current?.lossAllocatedPaise || 0,
            currentAccountBalancePaise: current?.currentBalancePaise || 0,
            totalWithdrawalsPaise: (capital?.capitalWithdrawnPaise || 0) +
                (current?.personalDrawingsPaise || 0) +
                (current?.otherWithdrawalsPaise || 0) +
                (loan?.totalLoanRepaidPaise || 0) +
                (expense?.totalReimbursedPaise || 0),
        },
        entries: filteredEntries,
    };
}
//# sourceMappingURL=ledgerService.js.map