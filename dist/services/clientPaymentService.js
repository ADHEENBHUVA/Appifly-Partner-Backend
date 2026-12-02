import mongoose from 'mongoose';
import { runInTransaction } from '../config/database.js';
import { CashAccount } from '../models/CashAccount.js';
import { Client } from '../models/Client.js';
import { ClientAdvanceAllocation } from '../models/ClientAdvanceAllocation.js';
import { ClientPayment, } from '../models/ClientPayment.js';
import { ClientRefund } from '../models/ClientRefund.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { getNextSequence } from '../models/Counter.js';
import { CreditNote } from '../models/CreditNote.js';
import { DebitNote } from '../models/DebitNote.js';
import { Invoice } from '../models/Invoice.js';
import { Project } from '../models/Project.js';
import { AppError } from '../utils/errors.js';
import { formatINR, getFinancialYear } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';
import { createBalancedJournalEntry } from './ledgerService.js';
import { notifyUsers } from './notificationService.js';
async function resolveCompanyAsset(paymentMethod, bankAccountId, cashAccountId, session) {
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
        throw new AppError('Destination bank account is required', 400, 'BANK_ACCOUNT_REQUIRED');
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
export async function recalculateProjectTotals(projectId, session) {
    const project = await Project.findById(projectId).session(session || null);
    if (!project)
        return null;
    const validPayments = await ClientPayment.find({
        projectId: project._id,
        status: 'approved',
    })
        .select('amountPaise refundedAmountPaise')
        .session(session || null)
        .lean();
    const allocations = await ClientAdvanceAllocation.find({
        projectId: project._id,
    })
        .select('allocatedAmountPaise')
        .session(session || null)
        .lean();
    // Direct approved payments linked to project + advance allocations to project
    // Note: payments with isAdvance=true that are NOT linked to projectId until allocated are counted via allocations
    const directReceived = validPayments.reduce((s, p) => s + p.amountPaise, 0);
    const directRefunded = validPayments.reduce((s, p) => s + p.refundedAmountPaise, 0);
    const allocatedFromAdvances = allocations.reduce((s, a) => s + a.allocatedAmountPaise, 0);
    // Avoid double counting if a payment had projectId set AND an allocation was created for the same payment
    const paymentIdsInProject = new Set(validPayments.map((p) => String(p._id)));
    const uniqueAllocated = allocations
        .filter((a) => !paymentIdsInProject.has(String(a.paymentId)))
        .reduce((s, a) => s + a.allocatedAmountPaise, 0);
    project.receivedAmountPaise = directReceived + (uniqueAllocated || allocatedFromAdvances);
    project.refundedAmountPaise = directRefunded;
    project.outstandingAmountPaise =
        project.totalProjectAmountPaise - project.receivedAmountPaise + project.refundedAmountPaise;
    await project.save({ session: session || undefined });
    return project;
}
function updateInvoicePaymentStatus(invoice) {
    invoice.outstandingAmountPaise =
        invoice.totalAmountPaise - invoice.paidAmountPaise + invoice.refundedAmountPaise;
    if (invoice.paymentStatus === 'cancelled')
        return;
    if (invoice.outstandingAmountPaise <= 0) {
        invoice.outstandingAmountPaise = 0;
        invoice.paymentStatus = 'paid';
    }
    else if (invoice.paidAmountPaise > invoice.refundedAmountPaise) {
        invoice.paymentStatus = 'partially_paid';
    }
    else if (new Date(invoice.dueDate) < new Date()) {
        invoice.paymentStatus = 'overdue';
    }
    else {
        invoice.paymentStatus = 'unpaid';
    }
}
export async function recordClientPayment(input, actor, meta = {}) {
    if (input.idempotencyKey) {
        const existing = await ClientPayment.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing)
            return existing;
    }
    return runInTransaction(async (session) => {
        let client = input.clientId
            ? await Client.findById(input.clientId).session(session || null)
            : null;
        if (!client) {
            const cleanName = input.clientName?.trim();
            if (!cleanName) {
                throw new AppError('Client Name is required', 400, 'CLIENT_NAME_REQUIRED');
            }
            const cleanCompany = input.companyName?.trim() || undefined;
            client = await Client.findOne({
                name: { $regex: `^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
                ...(cleanCompany ? { companyName: { $regex: `^${cleanCompany.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } } : {}),
            }).session(session || null);
            if (!client) {
                const cSeq = await getNextSequence('client_code', session);
                const clientCode = `CLT-${String(cSeq).padStart(3, '0')}`;
                const [createdClient] = await Client.create([
                    {
                        clientCode,
                        name: cleanName,
                        companyName: cleanCompany,
                        mobile: 'N/A',
                        email: `${clientCode.toLowerCase()}@client.local`,
                        clientType: cleanCompany ? 'Company' : 'Individual',
                        status: 'active',
                        joiningDate: new Date(input.paymentDate),
                        createdBy: actor._id,
                    },
                ], { session: session || undefined });
                client = createdClient;
            }
        }
        if (input.referenceNumber?.trim()) {
            const dup = await ClientPayment.findOne({
                referenceNumber: input.referenceNumber.trim(),
                status: { $in: ['pending_clearance', 'approved'] },
            }).session(session || null);
            if (dup) {
                throw new AppError(`Duplicate payment reference "${input.referenceNumber}" (matches ${dup.receiptNumber})`, 409, 'DUPLICATE_REFERENCE');
            }
        }
        const paymentDate = new Date(input.paymentDate);
        const fy = getFinancialYear(paymentDate);
        const seq = await getNextSequence(`rcpt_${fy}`, session);
        const receiptNumber = `RCPT-${fy}-${String(seq).padStart(5, '0')}`;
        const asset = await resolveCompanyAsset(input.paymentMethod, input.bankAccountId, input.cashAccountId, session);
        const isCheque = input.paymentMethod === 'Cheque';
        const isUnallocatedAdvance = !input.invoiceId && !input.projectId && input.category === 'Advance';
        const [payment] = await ClientPayment.create([
            {
                receiptNumber,
                idempotencyKey: input.idempotencyKey,
                clientId: client._id,
                clientName: client.name,
                companyName: input.companyName?.trim() || client.companyName,
                projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
                invoiceId: input.invoiceId ? new mongoose.Types.ObjectId(input.invoiceId) : undefined,
                paymentDate,
                financialYear: fy,
                amountPaise: input.amountPaise,
                refundedAmountPaise: 0,
                allocatedAmountPaise: isUnallocatedAdvance ? 0 : input.amountPaise,
                unallocatedAdvancePaise: isUnallocatedAdvance ? input.amountPaise : 0,
                isAdvance: isUnallocatedAdvance || input.category === 'Advance',
                paymentMethod: input.paymentMethod,
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                referenceNumber: input.referenceNumber?.trim() || undefined,
                chequeNumber: input.chequeNumber,
                chequeDate: input.chequeDate ? new Date(input.chequeDate) : undefined,
                category: input.category,
                invoiceReference: input.invoiceReference,
                gstDetails: input.gstDetails,
                description: input.description,
                notes: input.notes,
                attachmentDocumentId: input.attachmentDocumentId,
                status: isCheque ? 'pending_clearance' : 'approved',
                createdBy: actor._id,
                approvedBy: isCheque ? undefined : actor._id,
                approvedAt: isCheque ? undefined : new Date(),
            },
        ], { session: session || undefined });
        if (!isCheque) {
            await applyClientPaymentPosting(payment, client.name, asset, actor, session);
            await payment.save({ session: session || undefined });
        }
        await recordAuditLog({
            module: 'clientPayments',
            action: 'create',
            entityType: 'ClientPayment',
            entityId: payment._id,
            entityRef: payment.receiptNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                clientId: client._id,
                amountPaise: payment.amountPaise,
                paymentMethod: payment.paymentMethod,
                status: payment.status,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        await notifyUsers({
            type: 'client_payment_received',
            title: `Client Payment: ${formatINR(payment.amountPaise)}`,
            message: `${client.name} paid ${formatINR(payment.amountPaise)} via ${payment.paymentMethod} (${payment.receiptNumber}).`,
            entityType: 'ClientPayment',
            entityId: payment._id,
            roles: ['Master Admin', 'Super Admin', 'Admin', 'Accountant'],
            session,
        });
        return payment;
    });
}
async function applyClientPaymentPosting(payment, clientName, asset, actor, session) {
    if (asset.kind === 'bank' && asset.bankAccount) {
        asset.bankAccount.currentBalancePaise += payment.amountPaise;
        await asset.bankAccount.save({ session: session || undefined });
    }
    else if (asset.kind === 'cash' && asset.cashAccount) {
        asset.cashAccount.currentBalancePaise += payment.amountPaise;
        await asset.cashAccount.save({ session: session || undefined });
    }
    if (payment.unallocatedAdvancePaise > 0) {
        await Client.findByIdAndUpdate(payment.clientId, { $inc: { advanceBalancePaise: payment.unallocatedAdvancePaise } }, { session: session || undefined });
    }
    if (payment.invoiceId) {
        const invoice = await Invoice.findById(payment.invoiceId).session(session || null);
        if (invoice && invoice.paymentStatus !== 'cancelled') {
            invoice.paidAmountPaise += payment.amountPaise;
            updateInvoicePaymentStatus(invoice);
            await invoice.save({ session: session || undefined });
        }
    }
    if (payment.projectId) {
        await recalculateProjectTotals(payment.projectId, session);
    }
    const entry = await createBalancedJournalEntry({
        entryDate: payment.paymentDate,
        financialYear: payment.financialYear,
        description: `${payment.receiptNumber} - Client Payment from ${clientName}: ${payment.description}`,
        createdBy: actor._id,
        lines: [
            {
                accountCode: asset.accountCode,
                accountName: asset.accountName,
                accountType: 'Asset',
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                debitPaise: payment.amountPaise,
                creditPaise: 0,
                narration: `Client receipt ${payment.receiptNumber}`,
            },
            {
                accountCode: payment.unallocatedAdvancePaise > 0 ? 'CLIENT-ADVANCES' : 'CLIENT-REVENUE',
                accountName: payment.unallocatedAdvancePaise > 0
                    ? `${clientName} - Client Advance Liability`
                    : `${clientName} - Business Income / Receivable`,
                accountType: payment.unallocatedAdvancePaise > 0 ? 'Liability' : 'Income',
                debitPaise: 0,
                creditPaise: payment.amountPaise,
                narration: `${payment.category} payment from ${clientName}`,
            },
        ],
    }, session);
    payment.journalEntryId = entry._id;
}
export async function clearChequePayment(paymentId, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const payment = await ClientPayment.findById(paymentId).session(session || null);
        if (!payment)
            throw new AppError('Payment receipt not found', 404, 'PAYMENT_NOT_FOUND');
        if (payment.status !== 'pending_clearance') {
            throw new AppError('Only pending cheque payments can be cleared', 400, 'INVALID_STATUS');
        }
        const client = await Client.findById(payment.clientId).session(session || null);
        const asset = await resolveCompanyAsset(payment.paymentMethod, payment.bankAccountId, payment.cashAccountId, session);
        payment.status = 'approved';
        payment.clearedAt = new Date();
        payment.approvedBy = actor._id;
        payment.approvedAt = new Date();
        await applyClientPaymentPosting(payment, client?.name || 'Client', asset, actor, session);
        await payment.save({ session: session || undefined });
        await recordAuditLog({
            module: 'clientPayments',
            action: 'approve',
            entityType: 'ClientPayment',
            entityId: payment._id,
            entityRef: payment.receiptNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            previousValues: { status: 'pending_clearance' },
            updatedValues: { status: 'approved', clearedAt: payment.clearedAt },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return payment;
    });
}
export async function allocateClientAdvance(input, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const payment = await ClientPayment.findById(input.paymentId).session(session || null);
        if (!payment)
            throw new AppError('Advance payment not found', 404, 'PAYMENT_NOT_FOUND');
        if (payment.status !== 'approved') {
            throw new AppError('Only cleared/approved advances can be allocated', 400, 'INVALID_STATUS');
        }
        if (payment.unallocatedAdvancePaise < input.allocatedAmountPaise) {
            throw new AppError(`Allocation exceeds available advance balance (${formatINR(payment.unallocatedAdvancePaise)})`, 400, 'EXCEEDS_ADVANCE_BALANCE');
        }
        if (!input.invoiceId && !input.projectId) {
            throw new AppError('Select a target invoice or project', 400, 'TARGET_REQUIRED');
        }
        payment.unallocatedAdvancePaise -= input.allocatedAmountPaise;
        payment.allocatedAmountPaise += input.allocatedAmountPaise;
        await payment.save({ session: session || undefined });
        await Client.findByIdAndUpdate(payment.clientId, { $inc: { advanceBalancePaise: -input.allocatedAmountPaise } }, { session: session || undefined });
        const [allocation] = await ClientAdvanceAllocation.create([
            {
                clientId: payment.clientId,
                paymentId: payment._id,
                projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
                invoiceId: input.invoiceId ? new mongoose.Types.ObjectId(input.invoiceId) : undefined,
                allocatedAmountPaise: input.allocatedAmountPaise,
                allocationDate: input.allocationDate ? new Date(input.allocationDate) : new Date(),
                notes: input.notes,
                createdBy: actor._id,
            },
        ], { session: session || undefined });
        if (input.invoiceId) {
            const invoice = await Invoice.findById(input.invoiceId).session(session || null);
            if (!invoice)
                throw new AppError('Target invoice not found', 404, 'INVOICE_NOT_FOUND');
            invoice.paidAmountPaise += input.allocatedAmountPaise;
            updateInvoicePaymentStatus(invoice);
            await invoice.save({ session: session || undefined });
            if (invoice.projectId) {
                await recalculateProjectTotals(invoice.projectId, session);
            }
        }
        if (input.projectId) {
            await recalculateProjectTotals(input.projectId, session);
        }
        await recordAuditLog({
            module: 'clientPayments',
            action: 'update',
            entityType: 'ClientAdvanceAllocation',
            entityId: allocation._id,
            entityRef: payment.receiptNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                allocatedAmountPaise: input.allocatedAmountPaise,
                invoiceId: input.invoiceId,
                projectId: input.projectId,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return allocation;
    });
}
export async function createClientRefund(input, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const payment = await ClientPayment.findById(input.originalPaymentId).session(session || null);
        if (!payment || payment.status !== 'approved') {
            throw new AppError('Approved original payment receipt not found', 404, 'PAYMENT_NOT_FOUND');
        }
        const eligible = payment.amountPaise - payment.refundedAmountPaise;
        if (input.amountPaise > eligible) {
            throw new AppError(`Refund exceeds eligible amount (${formatINR(eligible)})`, 400, 'REFUND_EXCEEDS_ELIGIBLE');
        }
        const asset = await resolveCompanyAsset(input.paymentMethod, input.bankAccountId, input.cashAccountId, session);
        const availableAsset = asset.kind === 'bank'
            ? asset.bankAccount.currentBalancePaise
            : asset.cashAccount.currentBalancePaise;
        if (availableAsset < input.amountPaise) {
            throw new AppError(`Insufficient balance in ${asset.accountName} (${formatINR(availableAsset)})`, 400, 'INSUFFICIENT_FUNDS');
        }
        const refundDate = new Date(input.refundDate);
        const fy = getFinancialYear(refundDate);
        const seq = await getNextSequence(`rfnd_${fy}`, session);
        const refundNumber = `RFND-${fy}-${String(seq).padStart(5, '0')}`;
        const [refund] = await ClientRefund.create([
            {
                refundNumber,
                clientId: payment.clientId,
                projectId: payment.projectId,
                invoiceId: payment.invoiceId,
                originalPaymentId: payment._id,
                refundDate,
                financialYear: fy,
                amountPaise: input.amountPaise,
                reason: input.reason,
                paymentMethod: input.paymentMethod,
                bankAccountId: asset.bankAccount?._id,
                cashAccountId: asset.cashAccount?._id,
                referenceNumber: input.referenceNumber,
                attachmentDocumentId: input.attachmentDocumentId,
                status: 'approved',
                createdBy: actor._id,
                approvedBy: actor._id,
                approvedAt: new Date(),
            },
        ], { session: session || undefined });
        if (asset.kind === 'bank' && asset.bankAccount) {
            asset.bankAccount.currentBalancePaise -= input.amountPaise;
            await asset.bankAccount.save({ session: session || undefined });
        }
        else if (asset.kind === 'cash' && asset.cashAccount) {
            asset.cashAccount.currentBalancePaise -= input.amountPaise;
            await asset.cashAccount.save({ session: session || undefined });
        }
        payment.refundedAmountPaise += input.amountPaise;
        if (payment.unallocatedAdvancePaise > 0) {
            const deductAdv = Math.min(payment.unallocatedAdvancePaise, input.amountPaise);
            payment.unallocatedAdvancePaise -= deductAdv;
            await Client.findByIdAndUpdate(payment.clientId, { $inc: { advanceBalancePaise: -deductAdv } }, { session: session || undefined });
        }
        await payment.save({ session: session || undefined });
        if (payment.invoiceId) {
            const invoice = await Invoice.findById(payment.invoiceId).session(session || null);
            if (invoice) {
                invoice.refundedAmountPaise += input.amountPaise;
                updateInvoicePaymentStatus(invoice);
                await invoice.save({ session: session || undefined });
            }
        }
        if (payment.projectId) {
            await recalculateProjectTotals(payment.projectId, session);
        }
        const client = await Client.findById(payment.clientId).session(session || null);
        const entry = await createBalancedJournalEntry({
            entryDate: refundDate,
            financialYear: fy,
            description: `${refundNumber} - Client Refund (${payment.receiptNumber}): ${input.reason}`,
            createdBy: actor._id,
            lines: [
                {
                    accountCode: 'CLIENT-REFUNDS',
                    accountName: `${client?.name || 'Client'} - Client Refund`,
                    accountType: 'Income',
                    debitPaise: input.amountPaise,
                    creditPaise: 0,
                    narration: `Refund against ${payment.receiptNumber}`,
                },
                {
                    accountCode: asset.accountCode,
                    accountName: asset.accountName,
                    accountType: 'Asset',
                    bankAccountId: asset.bankAccount?._id,
                    cashAccountId: asset.cashAccount?._id,
                    debitPaise: 0,
                    creditPaise: input.amountPaise,
                    narration: `Refund disbursed (${refundNumber})`,
                },
            ],
        }, session);
        refund.journalEntryId = entry._id;
        await refund.save({ session: session || undefined });
        await recordAuditLog({
            module: 'clientRefunds',
            action: 'create',
            entityType: 'ClientRefund',
            entityId: refund._id,
            entityRef: refund.refundNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: { amountPaise: input.amountPaise, originalReceipt: payment.receiptNumber },
            reason: input.reason,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return refund;
    });
}
export async function reverseClientPayment(paymentId, reason, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const payment = await ClientPayment.findById(paymentId).session(session || null);
        if (!payment)
            throw new AppError('Payment receipt not found', 404, 'PAYMENT_NOT_FOUND');
        if (payment.status !== 'approved') {
            throw new AppError('Only approved payments can be reversed', 400, 'CANNOT_REVERSE');
        }
        if (payment.bankAccountId) {
            await CompanyBankAccount.findByIdAndUpdate(payment.bankAccountId, { $inc: { currentBalancePaise: -payment.amountPaise } }, { session: session || undefined });
        }
        else if (payment.cashAccountId) {
            await CashAccount.findByIdAndUpdate(payment.cashAccountId, { $inc: { currentBalancePaise: -payment.amountPaise } }, { session: session || undefined });
        }
        if (payment.unallocatedAdvancePaise > 0) {
            await Client.findByIdAndUpdate(payment.clientId, { $inc: { advanceBalancePaise: -payment.unallocatedAdvancePaise } }, { session: session || undefined });
        }
        if (payment.invoiceId) {
            const invoice = await Invoice.findById(payment.invoiceId).session(session || null);
            if (invoice) {
                invoice.paidAmountPaise = Math.max(0, invoice.paidAmountPaise - payment.amountPaise);
                updateInvoicePaymentStatus(invoice);
                await invoice.save({ session: session || undefined });
            }
        }
        payment.status = 'reversed';
        payment.reversedBy = actor._id;
        payment.reversedAt = new Date();
        payment.reversalReason = reason;
        await payment.save({ session: session || undefined });
        if (payment.projectId) {
            await recalculateProjectTotals(payment.projectId, session);
        }
        await recordAuditLog({
            module: 'clientPayments',
            action: 'reverse',
            entityType: 'ClientPayment',
            entityId: payment._id,
            entityRef: payment.receiptNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            previousValues: { status: 'approved' },
            updatedValues: { status: 'reversed' },
            reason,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return payment;
    });
}
export async function getClientLedgerData(clientId, options = {}) {
    const client = await Client.findById(clientId).lean();
    if (!client)
        throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
    const dateFilter = {};
    if (options.startDate)
        dateFilter.$gte = new Date(options.startDate);
    if (options.endDate) {
        const end = new Date(options.endDate);
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.$lte = end;
    }
    const [invoices, payments, refunds, creditNotes, debitNotes] = await Promise.all([
        Invoice.find({
            clientId: client._id,
            paymentStatus: { $ne: 'cancelled' },
            ...(options.startDate || options.endDate ? { invoiceDate: dateFilter } : {}),
        }).lean(),
        ClientPayment.find({
            clientId: client._id,
            status: 'approved',
            ...(options.startDate || options.endDate ? { paymentDate: dateFilter } : {}),
        }).lean(),
        ClientRefund.find({
            clientId: client._id,
            status: 'approved',
            ...(options.startDate || options.endDate ? { refundDate: dateFilter } : {}),
        }).lean(),
        CreditNote.find({ clientId: client._id, status: 'active' }).lean(),
        DebitNote.find({ clientId: client._id, status: 'active' }).lean(),
    ]);
    const invoicesRaisedPaise = invoices.reduce((s, i) => s + i.totalAmountPaise, 0);
    const paymentsReceivedPaise = payments.reduce((s, p) => s + p.amountPaise, 0);
    const refundsPaise = refunds.reduce((s, r) => s + r.amountPaise, 0);
    const creditNotesPaise = creditNotes.reduce((s, c) => s + c.amountPaise, 0);
    const debitNotesPaise = debitNotes.reduce((s, d) => s + d.amountPaise, 0);
    const outstandingBalancePaise = client.openingReceivablePaise +
        invoicesRaisedPaise +
        debitNotesPaise -
        creditNotesPaise -
        paymentsReceivedPaise +
        refundsPaise;
    const entries = [
        ...invoices.map((i) => ({
            date: i.invoiceDate,
            refNumber: i.invoiceNumber,
            entryType: i.invoiceType,
            debitPaise: i.totalAmountPaise,
            creditPaise: 0,
            description: `Invoice raised (${i.paymentStatus})`,
        })),
        ...payments.map((p) => ({
            date: p.paymentDate,
            refNumber: p.receiptNumber,
            entryType: `Payment (${p.paymentMethod})`,
            debitPaise: 0,
            creditPaise: p.amountPaise,
            description: p.description,
        })),
        ...refunds.map((r) => ({
            date: r.refundDate,
            refNumber: r.refundNumber,
            entryType: 'Refund',
            debitPaise: r.amountPaise,
            creditPaise: 0,
            description: r.reason,
        })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return {
        client,
        summary: {
            openingReceivablePaise: client.openingReceivablePaise,
            invoicesRaisedPaise,
            paymentsReceivedPaise,
            creditNotesPaise,
            debitNotesPaise,
            refundsPaise,
            advanceBalancePaise: client.advanceBalancePaise,
            outstandingBalancePaise: Math.max(0, outstandingBalancePaise),
        },
        entries,
    };
}
export async function getOutstandingDashboardData() {
    const now = new Date();
    const invoices = await Invoice.find({
        paymentStatus: { $in: ['unpaid', 'partially_paid', 'overdue'] },
        outstandingAmountPaise: { $gt: 0 },
    })
        .populate('clientId', 'clientCode name companyName email mobile')
        .populate('projectId', 'projectCode projectName')
        .sort({ dueDate: 1 })
        .lean();
    const aging = {
        notDuePaise: 0,
        days1to30Paise: 0,
        days31to60Paise: 0,
        days61to90Paise: 0,
        over90DaysPaise: 0,
    };
    let overdueTotalPaise = 0;
    let currentDuePaise = 0;
    const enrichedInvoices = invoices.map((inv) => {
        const diffDays = Math.floor((now.getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24));
        let bucket = 'Not Due';
        if (diffDays <= 0) {
            aging.notDuePaise += inv.outstandingAmountPaise;
            currentDuePaise += inv.outstandingAmountPaise;
        }
        else if (diffDays <= 30) {
            bucket = '1-30 Days Overdue';
            aging.days1to30Paise += inv.outstandingAmountPaise;
            overdueTotalPaise += inv.outstandingAmountPaise;
        }
        else if (diffDays <= 60) {
            bucket = '31-60 Days Overdue';
            aging.days31to60Paise += inv.outstandingAmountPaise;
            overdueTotalPaise += inv.outstandingAmountPaise;
        }
        else if (diffDays <= 90) {
            bucket = '61-90 Days Overdue';
            aging.days61to90Paise += inv.outstandingAmountPaise;
            overdueTotalPaise += inv.outstandingAmountPaise;
        }
        else {
            bucket = '> 90 Days Overdue';
            aging.over90DaysPaise += inv.outstandingAmountPaise;
            overdueTotalPaise += inv.outstandingAmountPaise;
        }
        return { ...inv, daysOverdue: Math.max(0, diffDays), agingBucket: bucket };
    });
    return {
        totals: {
            totalOutstandingPaise: overdueTotalPaise + currentDuePaise,
            currentDuePaise,
            overdueTotalPaise,
            overdueCount: enrichedInvoices.filter((i) => i.daysOverdue > 0).length,
        },
        aging,
        invoices: enrichedInvoices,
    };
}
//# sourceMappingURL=clientPaymentService.js.map