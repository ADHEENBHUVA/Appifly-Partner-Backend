import { z } from 'zod';
import { CashAccount } from '../models/CashAccount.js';
import { Client } from '../models/Client.js';
import { ClientAdvanceAllocation } from '../models/ClientAdvanceAllocation.js';
import { CLIENT_PAYMENT_CATEGORIES, CLIENT_PAYMENT_METHODS, ClientPayment, } from '../models/ClientPayment.js';
import { ClientRefund } from '../models/ClientRefund.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { JournalEntryLine } from '../models/JournalEntryLine.js';
import { recordAuditLog } from '../services/auditService.js';
import { allocateClientAdvance, clearChequePayment, createClientRefund, getClientLedgerData, getOutstandingDashboardData, recordClientPayment, reverseClientPayment, } from '../services/clientPaymentService.js';
import { asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';
export const createClientPaymentSchema = z.object({
    clientId: z.string().optional(),
    clientName: z.string().trim().min(1).max(120).optional(),
    companyName: z.string().trim().max(150).optional(),
    projectId: z.string().optional(),
    invoiceId: z.string().optional(),
    paymentDate: z.string().min(1),
    amountRupees: z.coerce.number().positive(),
    paymentMethod: z.enum(CLIENT_PAYMENT_METHODS),
    bankAccountId: z.string().optional(),
    cashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().optional(),
    chequeNumber: z.string().trim().optional(),
    chequeDate: z.string().optional(),
    category: z.enum(CLIENT_PAYMENT_CATEGORIES),
    invoiceReference: z.string().trim().optional(),
    gstDetails: z.string().trim().optional(),
    description: z.string().trim().min(1).max(500),
    notes: z.string().trim().optional(),
    attachmentDocumentId: z.string().optional(),
    idempotencyKey: z.string().trim().optional(),
});
export const allocateAdvanceSchema = z.object({
    paymentId: z.string().min(1),
    invoiceId: z.string().optional(),
    projectId: z.string().optional(),
    allocatedAmountRupees: z.coerce.number().positive(),
    allocationDate: z.string().optional(),
    notes: z.string().trim().optional(),
});
export const createRefundSchema = z.object({
    originalPaymentId: z.string().min(1),
    refundDate: z.string().min(1),
    amountRupees: z.coerce.number().positive(),
    reason: z.string().trim().min(2),
    paymentMethod: z.enum(CLIENT_PAYMENT_METHODS),
    bankAccountId: z.string().optional(),
    cashAccountId: z.string().optional(),
    referenceNumber: z.string().trim().optional(),
    attachmentDocumentId: z.string().optional(),
});
export const listClientPayments = asyncHandler(async (req, res) => {
    const { clientId, projectId, status, isAdvance, paymentMethod, search, startDate, endDate, month, year, } = req.query;
    const filter = {};
    if (clientId)
        filter.clientId = clientId;
    if (projectId)
        filter.projectId = projectId;
    if (status)
        filter.status = status;
    if (paymentMethod)
        filter.paymentMethod = paymentMethod;
    if (isAdvance === 'true')
        filter.unallocatedAdvancePaise = { $gt: 0 };
    if (startDate || endDate) {
        const range = {};
        if (startDate)
            range.$gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setUTCHours(23, 59, 59, 999);
            range.$lte = end;
        }
        filter.paymentDate = range;
    }
    else if (month && year) {
        const m = Number(month) - 1;
        const y = Number(year);
        filter.paymentDate = {
            $gte: new Date(Date.UTC(y, m, 1)),
            $lte: new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999)),
        };
    }
    else if (year) {
        const y = Number(year);
        filter.paymentDate = {
            $gte: new Date(Date.UTC(y, 0, 1)),
            $lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)),
        };
    }
    if (search) {
        const regex = { $regex: search, $options: 'i' };
        filter.$or = [
            { receiptNumber: regex },
            { clientName: regex },
            { companyName: regex },
            { referenceNumber: regex },
            { description: regex },
        ];
    }
    const items = await ClientPayment.find(filter)
        .populate('clientId', 'clientCode name companyName')
        .populate('projectId', 'projectCode projectName')
        .populate('invoiceId', 'invoiceNumber totalAmountPaise')
        .populate('bankAccountId', 'bankName accountName')
        .populate('cashAccountId', 'accountName')
        .sort({ paymentDate: -1, createdAt: -1 })
        .lean();
    res.json({ success: true, data: items });
});
export const createClientPayment = asyncHandler(async (req, res) => {
    const body = req.body;
    const payment = await recordClientPayment({
        clientId: body.clientId,
        clientName: body.clientName,
        companyName: body.companyName,
        projectId: body.projectId,
        invoiceId: body.invoiceId,
        paymentDate: body.paymentDate,
        amountPaise: toPaise(body.amountRupees),
        paymentMethod: body.paymentMethod,
        bankAccountId: body.bankAccountId,
        cashAccountId: body.cashAccountId,
        referenceNumber: body.referenceNumber,
        chequeNumber: body.chequeNumber,
        chequeDate: body.chequeDate,
        category: body.category,
        invoiceReference: body.invoiceReference,
        gstDetails: body.gstDetails,
        description: body.description,
        notes: body.notes,
        attachmentDocumentId: body.attachmentDocumentId,
        idempotencyKey: body.idempotencyKey,
    }, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    res.status(201).json({ success: true, data: payment });
});
export const clearCheque = asyncHandler(async (req, res) => {
    const payment = await clearChequePayment(String(req.params.id), { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    res.json({ success: true, data: payment });
});
export const reversePayment = asyncHandler(async (req, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
        res.status(400).json({
            success: false,
            error: { code: 'REASON_REQUIRED', message: 'Reason for reversal (min 3 characters) is required' },
        });
        return;
    }
    const payment = await reverseClientPayment(String(req.params.id), reason, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    res.json({ success: true, data: payment });
});
export const deletePayment = asyncHandler(async (req, res) => {
    const payment = await ClientPayment.findById(req.params.id);
    if (!payment) {
        res.status(404).json({
            success: false,
            error: { code: 'PAYMENT_NOT_FOUND', message: 'Client payment receipt not found' },
        });
        return;
    }
    if (payment.status === 'approved') {
        if (payment.bankAccountId) {
            await CompanyBankAccount.findByIdAndUpdate(payment.bankAccountId, {
                $inc: { currentBalancePaise: -payment.amountPaise },
            });
        }
        else if (payment.cashAccountId) {
            await CashAccount.findByIdAndUpdate(payment.cashAccountId, {
                $inc: { currentBalancePaise: -payment.amountPaise },
            });
        }
        if (payment.unallocatedAdvancePaise > 0 && payment.clientId) {
            await Client.findByIdAndUpdate(payment.clientId, {
                $inc: { advanceBalancePaise: -payment.unallocatedAdvancePaise },
            });
        }
    }
    if (payment.journalEntryId) {
        await JournalEntryLine.deleteMany({ journalEntryId: payment.journalEntryId });
        await JournalEntry.deleteOne({ _id: payment.journalEntryId });
    }
    await ClientPayment.deleteOne({ _id: payment._id });
    await recordAuditLog({
        module: 'clientPayments',
        action: 'update',
        entityType: 'ClientPayment',
        entityId: payment._id,
        entityRef: payment.receiptNumber,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        previousValues: {
            receiptNumber: payment.receiptNumber,
            clientName: payment.clientName,
            amountPaise: payment.amountPaise,
            status: payment.status,
        },
        reason: 'Deleted client payment receipt',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: { message: 'Client payment receipt deleted.' } });
});
export const restoreReversedPayment = asyncHandler(async (req, res) => {
    const payment = await ClientPayment.findById(req.params.id);
    if (!payment) {
        res.status(404).json({
            success: false,
            error: { code: 'PAYMENT_NOT_FOUND', message: 'Client payment receipt not found' },
        });
        return;
    }
    if (payment.status !== 'reversed') {
        res.status(400).json({
            success: false,
            error: { code: 'INVALID_STATUS', message: 'Only reversed receipts can be restored' },
        });
        return;
    }
    if (payment.bankAccountId) {
        await CompanyBankAccount.findByIdAndUpdate(payment.bankAccountId, {
            $inc: { currentBalancePaise: payment.amountPaise },
        });
    }
    else if (payment.cashAccountId) {
        await CashAccount.findByIdAndUpdate(payment.cashAccountId, {
            $inc: { currentBalancePaise: payment.amountPaise },
        });
    }
    if (payment.unallocatedAdvancePaise > 0 && payment.clientId) {
        await Client.findByIdAndUpdate(payment.clientId, {
            $inc: { advanceBalancePaise: payment.unallocatedAdvancePaise },
        });
    }
    payment.status = 'approved';
    payment.reversedBy = undefined;
    payment.reversedAt = undefined;
    payment.reversalReason = undefined;
    await payment.save();
    await recordAuditLog({
        module: 'clientPayments',
        action: 'approve',
        entityType: 'ClientPayment',
        entityId: payment._id,
        entityRef: payment.receiptNumber,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        previousValues: { status: 'reversed' },
        updatedValues: { status: 'approved' },
        reason: 'Restored reversed client payment receipt',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: payment });
});
export const allocateAdvance = asyncHandler(async (req, res) => {
    const body = req.body;
    const allocation = await allocateClientAdvance({
        paymentId: body.paymentId,
        invoiceId: body.invoiceId,
        projectId: body.projectId,
        allocatedAmountPaise: toPaise(body.allocatedAmountRupees),
        allocationDate: body.allocationDate,
        notes: body.notes,
    }, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    res.status(201).json({ success: true, data: allocation });
});
export const listAdvanceAllocations = asyncHandler(async (_req, res) => {
    const allocations = await ClientAdvanceAllocation.find()
        .populate('clientId', 'clientCode name')
        .populate('paymentId', 'receiptNumber amountPaise')
        .populate('invoiceId', 'invoiceNumber')
        .populate('projectId', 'projectCode projectName')
        .sort({ createdAt: -1 })
        .lean();
    res.json({ success: true, data: allocations });
});
export const listRefunds = asyncHandler(async (_req, res) => {
    const refunds = await ClientRefund.find()
        .populate('clientId', 'clientCode name')
        .populate('originalPaymentId', 'receiptNumber')
        .populate('projectId', 'projectCode projectName')
        .sort({ refundDate: -1 })
        .lean();
    res.json({ success: true, data: refunds });
});
export const createRefund = asyncHandler(async (req, res) => {
    const body = req.body;
    const refund = await createClientRefund({
        originalPaymentId: body.originalPaymentId,
        refundDate: body.refundDate,
        amountPaise: toPaise(body.amountRupees),
        reason: body.reason,
        paymentMethod: body.paymentMethod,
        bankAccountId: body.bankAccountId,
        cashAccountId: body.cashAccountId,
        referenceNumber: body.referenceNumber,
        attachmentDocumentId: body.attachmentDocumentId,
    }, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    res.status(201).json({ success: true, data: refund });
});
export const getClientLedger = asyncHandler(async (req, res) => {
    const { startDate, endDate } = req.query;
    const data = await getClientLedgerData(String(req.params.clientId), { startDate, endDate });
    res.json({ success: true, data });
});
export const getOutstandingDashboard = asyncHandler(async (_req, res) => {
    const data = await getOutstandingDashboardData();
    res.json({ success: true, data });
});
//# sourceMappingURL=clientPaymentController.js.map