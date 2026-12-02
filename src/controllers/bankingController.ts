import { Response } from 'express';
import { z } from 'zod';
import { runInTransaction } from '../config/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { CashAccount } from '../models/CashAccount.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { getNextSequence } from '../models/Counter.js';
import { Transaction } from '../models/Transaction.js';
import { recordAuditLog } from '../services/auditService.js';
import { createBalancedJournalEntry, postInternalTransfer } from '../services/ledgerService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { getFinancialYear, toPaise } from '../utils/money.js';

export const createBankAccountSchema = z.object({
  accountName: z.string().trim().min(2).max(120),
  bankName: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().min(4).max(40),
  ifscCode: z.string().trim().min(4).max(20),
  branch: z.string().trim().max(120).optional(),
  accountType: z.enum(['Current', 'Savings', 'Overdraft']).default('Current'),
  openingBalanceRupees: z.coerce.number().min(0).default(0),
  isPrimary: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional(),
});

export const updateBankAccountSchema = z.object({
  accountName: z.string().trim().min(2).max(120).optional(),
  bankName: z.string().trim().min(2).max(120).optional(),
  ifscCode: z.string().trim().min(4).max(20).optional(),
  branch: z.string().trim().max(120).optional(),
  accountType: z.enum(['Current', 'Savings', 'Overdraft']).optional(),
  isPrimary: z.boolean().optional(),
  status: z.enum(['active', 'inactive', 'closed']).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const reconcileAccountSchema = z.object({
  accountKind: z.enum(['bank', 'cash']),
  accountId: z.string().min(1),
  statementDate: z.string().min(1),
  statementBalanceRupees: z.coerce.number(),
  transactionIds: z.array(z.string()).optional().default([]),
  notes: z.string().trim().optional(),
});

export const listBankAndCashAccounts = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const [bankAccounts, cashAccounts] = await Promise.all([
      CompanyBankAccount.find().sort({ isPrimary: -1, createdAt: 1 }).lean(),
      CashAccount.find().sort({ createdAt: 1 }).lean(),
    ]);

    const totalBankBalancePaise = bankAccounts
      .filter((b) => b.status === 'active')
      .reduce((sum, b) => sum + b.currentBalancePaise, 0);
    const totalCashBalancePaise = cashAccounts
      .filter((c) => c.status === 'active')
      .reduce((sum, c) => sum + c.currentBalancePaise, 0);

    res.json({
      success: true,
      data: {
        bankAccounts,
        cashAccounts,
        totals: {
          totalBankBalancePaise,
          totalCashBalancePaise,
          totalLiquidityPaise: totalBankBalancePaise + totalCashBalancePaise,
        },
      },
    });
  },
);

export const createBankAccount = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body;
    const dup = await CompanyBankAccount.findOne({ accountNumber: body.accountNumber });
    if (dup) throw new AppError('Bank account number already exists', 409, 'BANK_EXISTS');

    const bank = await runInTransaction(async (session) => {
      if (body.isPrimary) {
        await CompanyBankAccount.updateMany({}, { isPrimary: false }, { session: session || undefined });
      }
      const seq = await getNextSequence('bank_code', session);
      const accountCode = `BANK-${String(seq).padStart(3, '0')}`;
      const openingPaise = toPaise(body.openingBalanceRupees || 0);

      const [created] = await CompanyBankAccount.create(
        [
          {
            accountCode,
            accountName: body.accountName,
            bankName: body.bankName,
            accountNumber: body.accountNumber,
            ifscCode: body.ifscCode.toUpperCase(),
            branch: body.branch,
            accountType: body.accountType,
            openingBalancePaise: openingPaise,
            currentBalancePaise: openingPaise,
            isPrimary: Boolean(body.isPrimary),
            notes: body.notes,
            createdBy: req.user!._id,
          },
        ],
        { session: session || undefined },
      );

      if (openingPaise > 0) {
        const now = new Date();
        await createBalancedJournalEntry(
          {
            entryDate: now,
            financialYear: getFinancialYear(now),
            description: `Opening balance for ${created.bankName} - ${created.accountName}`,
            createdBy: req.user!._id,
            lines: [
              {
                accountCode: created.accountCode,
                accountName: `${created.bankName} - ${created.accountName}`,
                accountType: 'Asset',
                bankAccountId: created._id,
                debitPaise: openingPaise,
                creditPaise: 0,
                narration: 'Opening bank balance',
              },
              {
                accountCode: 'OPENING-BAL-EQUITY',
                accountName: 'Opening Balance Equity',
                accountType: 'Equity',
                debitPaise: 0,
                creditPaise: openingPaise,
                narration: 'Opening balance offset',
              },
            ],
          },
          session,
        );
      }

      await recordAuditLog({
        module: 'banking',
        action: 'create',
        entityType: 'CompanyBankAccount',
        entityId: created._id,
        entityRef: created.accountCode,
        actorId: req.user!._id,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        updatedValues: {
          accountCode: created.accountCode,
          bankName: created.bankName,
          openingBalancePaise: openingPaise,
        },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        session,
      });

      return created;
    });

    res.status(201).json({ success: true, data: bank });
  },
);

export const updateBankAccount = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const bank = await CompanyBankAccount.findById(req.params.id);
    if (!bank) throw new AppError('Bank account not found', 404, 'BANK_NOT_FOUND');

    const prev = bank.toObject() as unknown as Record<string, unknown>;
    const body = req.body;
    if (body.isPrimary) {
      await CompanyBankAccount.updateMany({ _id: { $ne: bank._id } }, { isPrimary: false });
    }
    if (body.accountName !== undefined) bank.accountName = body.accountName;
    if (body.bankName !== undefined) bank.bankName = body.bankName;
    if (body.ifscCode !== undefined) bank.ifscCode = body.ifscCode.toUpperCase();
    if (body.branch !== undefined) bank.branch = body.branch;
    if (body.accountType !== undefined) bank.accountType = body.accountType;
    if (body.isPrimary !== undefined) bank.isPrimary = body.isPrimary;
    if (body.status !== undefined) bank.status = body.status;
    if (body.notes !== undefined) bank.notes = body.notes;
    await bank.save();

    await recordAuditLog({
      module: 'banking',
      action: 'update',
      entityType: 'CompanyBankAccount',
      entityId: bank._id,
      entityRef: bank.accountCode,
      actorId: req.user!._id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      previousValues: prev,
      updatedValues: bank.toObject() as unknown as Record<string, unknown>,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, data: bank });
  },
);

export const createInternalTransfer = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body;
    const txn = await postInternalTransfer(
      {
        transferType: body.transferType,
        amountPaise: toPaise(body.amountRupees),
        transferDate: body.transferDate,
        sourceBankAccountId: body.sourceBankAccountId,
        sourceCashAccountId: body.sourceCashAccountId,
        targetBankAccountId: body.targetBankAccountId,
        targetCashAccountId: body.targetCashAccountId,
        referenceNumber: body.referenceNumber,
        description: body.description,
        notes: body.notes,
        idempotencyKey: body.idempotencyKey,
      },
      { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
      { ip: req.ip, userAgent: req.headers['user-agent'] },
    );

    res.status(201).json({ success: true, data: txn });
  },
);

export const reconcileAccount = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { accountKind, accountId, statementDate, statementBalanceRupees, transactionIds, notes } =
      req.body;
    const statementBalancePaise = toPaise(statementBalanceRupees);
    const recDate = new Date(statementDate);

    if (transactionIds && transactionIds.length > 0) {
      await Transaction.updateMany(
        { _id: { $in: transactionIds }, approvalStatus: 'approved' },
        { reconciled: true, reconciledAt: recDate },
      );
    }

    let accountDoc;
    if (accountKind === 'bank') {
      accountDoc = await CompanyBankAccount.findByIdAndUpdate(
        accountId,
        { lastReconciledDate: recDate, lastReconciledBalancePaise: statementBalancePaise },
        { new: true },
      );
    } else {
      accountDoc = await CashAccount.findByIdAndUpdate(
        accountId,
        { lastReconciledDate: recDate, lastReconciledBalancePaise: statementBalancePaise },
        { new: true },
      );
    }

    if (!accountDoc) throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

    const differencePaise = statementBalancePaise - accountDoc.currentBalancePaise;

    await recordAuditLog({
      module: 'banking',
      action: 'reconcile',
      entityType: accountKind === 'bank' ? 'CompanyBankAccount' : 'CashAccount',
      entityId: accountDoc._id,
      entityRef: accountDoc.accountCode,
      actorId: req.user!._id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      updatedValues: {
        statementDate: recDate,
        statementBalancePaise,
        bookBalancePaise: accountDoc.currentBalancePaise,
        differencePaise,
        reconciledTransactions: transactionIds?.length || 0,
      },
      reason: notes,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({
      success: true,
      data: {
        account: accountDoc,
        statementBalancePaise,
        bookBalancePaise: accountDoc.currentBalancePaise,
        differencePaise,
        matched: differencePaise === 0,
      },
    });
  },
);

export const getAccountHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { kind, id } = req.params;
  const filter: Record<string, unknown> = {
    approvalStatus: { $in: ['approved', 'reversed'] },
  };
  if (kind === 'bank') {
    filter.$or = [{ bankAccountId: id }, { targetBankAccountId: id }];
  } else {
    filter.$or = [{ cashAccountId: id }, { targetCashAccountId: id }];
  }

  const transactions = await Transaction.find(filter)
    .populate('partnerId', 'name partnerCode')
    .populate('bankAccountId', 'accountName bankName')
    .populate('targetBankAccountId', 'accountName bankName')
    .populate('cashAccountId', 'accountName')
    .populate('targetCashAccountId', 'accountName')
    .sort({ transactionDate: -1, createdAt: -1 })
    .lean();

  res.json({ success: true, data: transactions });
});

export const getCashFlowStatement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, financialYear } = req.query as Record<string, string | undefined>;
    const filter: Record<string, unknown> = { approvalStatus: 'approved' };
    if (financialYear) filter.financialYear = financialYear;
    if (startDate || endDate) {
      const range: Record<string, Date> = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
      }
      filter.transactionDate = range;
    }

    const txns = await Transaction.find(filter).populate('partnerId', 'name partnerCode').lean();

    const inflows = txns.filter((t) => t.direction === 'inflow');
    const outflows = txns.filter((t) => t.direction === 'outflow');
    const transfers = txns.filter((t) => t.direction === 'transfer');

    const groupByCat = (list: typeof txns) => {
      const map = new Map<string, { category: string; count: number; totalPaise: number }>();
      for (const t of list) {
        const key = t.category || t.type;
        const curr = map.get(key) || { category: key, count: 0, totalPaise: 0 };
        curr.count += 1;
        curr.totalPaise += t.amountPaise;
        map.set(key, curr);
      }
      return Array.from(map.values());
    };

    const totalInflowPaise = inflows.reduce((s, t) => s + t.amountPaise, 0);
    const totalOutflowPaise = outflows.reduce((s, t) => s + t.amountPaise, 0);
    const totalTransferVolumePaise = transfers.reduce((s, t) => s + t.amountPaise, 0);

    const [banks, cash] = await Promise.all([
      CompanyBankAccount.find({ status: 'active' }).lean(),
      CashAccount.find({ status: 'active' }).lean(),
    ]);

    const closingBankPaise = banks.reduce((s, b) => s + b.currentBalancePaise, 0);
    const closingCashPaise = cash.reduce((s, c) => s + c.currentBalancePaise, 0);

    res.json({
      success: true,
      data: {
        inflowsByCategory: groupByCat(inflows),
        outflowsByCategory: groupByCat(outflows),
        transfersByType: groupByCat(transfers),
        totals: {
          totalInflowPaise,
          totalOutflowPaise,
          netCashFlowPaise: totalInflowPaise - totalOutflowPaise,
          totalTransferVolumePaise,
          closingBankPaise,
          closingCashPaise,
          closingLiquidityPaise: closingBankPaise + closingCashPaise,
        },
      },
    });
  },
);
