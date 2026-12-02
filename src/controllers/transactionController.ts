import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { Approval } from '../models/Approval.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { JournalEntryLine } from '../models/JournalEntryLine.js';
import { Partner } from '../models/Partner.js';
import { Transaction } from '../models/Transaction.js';
import {
  createWithdrawalRequest,
  getPartnerLedgerData,
  postDepositTransaction,
  reversePostedTransaction,
  reviewTransactionApproval,
  updatePendingTransaction,
} from '../services/ledgerService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';

export const listTransactions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    partnerId,
    type,
    direction,
    category,
    startDate,
    endDate,
    month,
    year,
    financialYear,
    minAmountRupees,
    maxAmountRupees,
    paymentMethod,
    approvalStatus,
    bankAccountId,
    cashAccountId,
    search,
    page = '1',
    limit = '50',
  } = req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = {};
  if (partnerId) {
    filter.partnerId = partnerId;
  } else {
    const trashedPartners = await Partner.find({ isDeleted: true }).select('_id').lean();
    if (trashedPartners.length > 0) {
      filter.partnerId = { $nin: trashedPartners.map((p) => p._id) };
    }
  }
  if (type) filter.type = type;
  if (direction) filter.direction = direction;
  if (category) filter.category = category;
  if (financialYear) filter.financialYear = financialYear;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (approvalStatus) filter.approvalStatus = approvalStatus;
  if (bankAccountId) {
    filter.$or = [{ bankAccountId }, { targetBankAccountId: bankAccountId }];
  }
  if (cashAccountId) {
    filter.$or = [{ cashAccountId }, { targetCashAccountId: cashAccountId }];
  }

  if (startDate || endDate) {
    const dateRange: Record<string, Date> = {};
    if (startDate) dateRange.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      dateRange.$lte = end;
    }
    filter.transactionDate = dateRange;
  } else if (month && year) {
    const m = Number(month) - 1;
    const y = Number(year);
    const start = new Date(Date.UTC(y, m, 1));
    const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
    filter.transactionDate = { $gte: start, $lte: end };
  } else if (year) {
    const y = Number(year);
    filter.transactionDate = {
      $gte: new Date(Date.UTC(y, 0, 1)),
      $lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)),
    };
  }

  if (minAmountRupees || maxAmountRupees) {
    const amtRange: Record<string, number> = {};
    if (minAmountRupees) amtRange.$gte = toPaise(Number(minAmountRupees));
    if (maxAmountRupees) amtRange.$lte = toPaise(Number(maxAmountRupees));
    filter.amountPaise = amtRange;
  }

  if (search) {
    const regex = { $regex: search, $options: 'i' };
    filter.$and = [
      ...(Array.isArray(filter.$and) ? (filter.$and as unknown[]) : []),
      {
        $or: [{ transactionNumber: regex }, { referenceNumber: regex }, { description: regex }],
      },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .populate('partnerId', 'name partnerCode')
      .populate('bankAccountId', 'accountName bankName accountNumber accountCode')
      .populate('cashAccountId', 'accountName accountCode')
      .populate('targetBankAccountId', 'accountName bankName accountNumber accountCode')
      .populate('targetCashAccountId', 'accountName accountCode')
      .populate('createdBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .populate('rejectedBy', 'name email role')
      .populate('attachmentDocumentId', 'title originalName category')
      .sort({ transactionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getTransactionById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const txn = await Transaction.findById(req.params.id)
    .populate('partnerId', 'name partnerCode email mobile')
    .populate('bankAccountId', 'accountName bankName accountNumber accountCode')
    .populate('cashAccountId', 'accountName accountCode')
    .populate('targetBankAccountId', 'accountName bankName accountNumber accountCode')
    .populate('targetCashAccountId', 'accountName accountCode')
    .populate('createdBy', 'name email role')
    .populate('approvedBy', 'name email role')
    .populate('rejectedBy', 'name email role')
    .populate('attachmentDocumentId')
    .lean();

  if (!txn) throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');

  let journalEntry = null;
  let journalLines: unknown[] = [];
  if (txn.journalEntryId) {
    journalEntry = await JournalEntry.findById(txn.journalEntryId).lean();
    journalLines = await JournalEntryLine.find({ journalEntryId: txn.journalEntryId })
      .sort({ lineNumber: 1 })
      .lean();
  }

  res.json({
    success: true,
    data: { transaction: txn, journalEntry, journalLines },
  });
});

export const createDeposit = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body;
  const txn = await postDepositTransaction(
    {
      partnerId: body.partnerId,
      amountPaise: toPaise(body.amountRupees),
      depositDate: body.depositDate,
      paymentMethod: body.paymentMethod,
      bankAccountId: body.bankAccountId,
      cashAccountId: body.cashAccountId,
      referenceNumber: body.referenceNumber,
      category: body.category,
      description: body.description,
      notes: body.notes,
      attachmentDocumentId: body.attachmentDocumentId,
      idempotencyKey: body.idempotencyKey,
    },
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );

  res.status(201).json({ success: true, data: txn });
});

export const createWithdrawal = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body;
  const canApprove = req.permissions?.withdrawals?.approve === true;
  const txn = await createWithdrawalRequest(
    {
      partnerId: body.partnerId,
      amountPaise: toPaise(body.amountRupees),
      withdrawalDate: body.withdrawalDate,
      paymentMethod: body.paymentMethod,
      bankAccountId: body.bankAccountId,
      cashAccountId: body.cashAccountId,
      referenceNumber: body.referenceNumber,
      category: body.category,
      description: body.description,
      notes: body.notes,
      attachmentDocumentId: body.attachmentDocumentId,
      idempotencyKey: body.idempotencyKey,
      autoApproveIfPermitted: body.autoApproveIfPermitted,
    },
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role, canApprove },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );

  res.status(201).json({ success: true, data: txn });
});

export const approveTransaction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const txn = await reviewTransactionApproval(
    String(req.params.id),
    'approve',
    req.body?.reason,
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  res.json({ success: true, data: txn });
});

export const rejectTransaction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const txn = await reviewTransactionApproval(
    String(req.params.id),
    'reject',
    req.body?.reason,
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  res.json({ success: true, data: txn });
});

export const editPendingTransaction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body;
  const txn = await updatePendingTransaction(
    String(req.params.id),
    {
      amountPaise: body.amountRupees !== undefined ? toPaise(body.amountRupees) : undefined,
      transactionDate: body.transactionDate,
      paymentMethod: body.paymentMethod,
      bankAccountId: body.bankAccountId,
      cashAccountId: body.cashAccountId,
      referenceNumber: body.referenceNumber,
      description: body.description,
      notes: body.notes,
      reason: body.reason,
    },
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  res.json({ success: true, data: txn });
});

export const reverseTransaction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const result = await reversePostedTransaction(
    String(req.params.id),
    req.body.reason,
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  res.json({ success: true, data: result });
});

export const listPendingApprovals = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const trashedPartners = await Partner.find({ isDeleted: true }).select('_id').lean();
  const filter: Record<string, unknown> = { status: 'pending' };
  if (trashedPartners.length > 0) {
    filter.partnerId = { $nin: trashedPartners.map((p) => p._id) };
  }
  const approvals = await Approval.find(filter)
    .populate('partnerId', 'name partnerCode')
    .populate('requestedBy', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: approvals });
});

export const getPartnerLedger = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { startDate, endDate, financialYear } = req.query as Record<string, string | undefined>;
  const data = await getPartnerLedgerData(String(req.params.partnerId), {
    startDate,
    endDate,
    financialYear,
  });
  res.json({ success: true, data });
});
