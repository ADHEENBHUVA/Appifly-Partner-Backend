import mongoose, { ClientSession } from 'mongoose';
import { runInTransaction } from '../config/database.js';
import { getNextSequence } from '../models/Counter.js';
import { Partner, IPartner } from '../models/Partner.js';
import { PartnerCapitalAccount } from '../models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { PartnerExpenseAccount } from '../models/PartnerExpenseAccount.js';
import { PartnerLoanAccount } from '../models/PartnerLoanAccount.js';
import { Transaction } from '../models/Transaction.js';
import { DocumentRecord } from '../models/Document.js';
import { ProfitAllocation } from '../models/ProfitAllocation.js';
import { AppError } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';

export async function initializePartnerAccounts(
  partner: IPartner,
  session?: ClientSession | null,
) {
  await PartnerCapitalAccount.create(
    [
      {
        partnerId: partner._id,
        accountCode: `CAP-${partner.partnerCode}`,
      },
    ],
    { session: session || undefined },
  );
  await PartnerCurrentAccount.create(
    [
      {
        partnerId: partner._id,
        accountCode: `CUR-${partner.partnerCode}`,
      },
    ],
    { session: session || undefined },
  );
  await PartnerLoanAccount.create(
    [
      {
        partnerId: partner._id,
        accountCode: `LOAN-${partner.partnerCode}`,
      },
    ],
    { session: session || undefined },
  );
  await PartnerExpenseAccount.create(
    [
      {
        partnerId: partner._id,
        accountCode: `EXP-${partner.partnerCode}`,
      },
    ],
    { session: session || undefined },
  );
}

export async function createPartnerRecord(
  input: {
    name: string;
    profilePhotoUrl?: string;
    mobile: string;
    email: string;
    address?: string;
    joiningDate: string;
    initialCapitalRupees: number;
    partnershipPercentage: number;
    bankDetails?: IPartner['bankDetails'];
    panNumber?: string;
    status?: 'active' | 'inactive' | 'exited';
    notes?: string;
  },
  actor: { _id: mongoose.Types.ObjectId; name: string; role: string },
  meta: { ip?: string; userAgent?: string } = {},
) {
  const existingEmail = await Partner.findOne({ email: input.email.toLowerCase().trim() });
  if (existingEmail) {
    throw new AppError('A partner with this email already exists', 409, 'PARTNER_EMAIL_EXISTS');
  }

  return runInTransaction(async (session) => {
    const seq = await getNextSequence('partner_code', session);
    const partnerCode = `PTR-${String(seq).padStart(3, '0')}`;
    const initialCapitalPaise = toPaise(input.initialCapitalRupees || 0);

    const [partner] = await Partner.create(
      [
        {
          partnerCode,
          name: input.name,
          profilePhotoUrl: input.profilePhotoUrl,
          mobile: input.mobile,
          email: input.email.toLowerCase().trim(),
          address: input.address,
          joiningDate: new Date(input.joiningDate),
          initialCapitalPaise,
          partnershipPercentage: input.partnershipPercentage,
          bankDetails: input.bankDetails,
          panNumber: input.panNumber,
          status: input.status || 'active',
          notes: input.notes,
          createdBy: actor._id,
        },
      ],
      { session: session || undefined },
    );

    await initializePartnerAccounts(partner, session);

    await recordAuditLog({
      module: 'partners',
      action: 'create',
      entityType: 'Partner',
      entityId: partner._id,
      entityRef: partner.partnerCode,
      actorId: actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      updatedValues: {
        partnerCode: partner.partnerCode,
        name: partner.name,
        partnershipPercentage: partner.partnershipPercentage,
        initialCapitalPaise,
      },
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      session,
    });

    return partner;
  });
}

export async function getPartnerWithAccounts(partnerId: string): Promise<Record<string, unknown>> {
  const partner = await Partner.findById(partnerId).lean();
  if (!partner) {
    throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
  }

  const [capitalAccount, currentAccount, loanAccount, expenseAccount, transactions, documents, profitAllocations] =
    await Promise.all([
      PartnerCapitalAccount.findOne({ partnerId: partner._id }).lean(),
      PartnerCurrentAccount.findOne({ partnerId: partner._id }).lean(),
      PartnerLoanAccount.findOne({ partnerId: partner._id }).lean(),
      PartnerExpenseAccount.findOne({ partnerId: partner._id }).lean(),
      Transaction.find({ partnerId: partner._id })
        .populate('bankAccountId', 'accountName bankName accountNumber')
        .populate('cashAccountId', 'accountName')
        .populate('createdBy', 'name email role')
        .populate('approvedBy', 'name email role')
        .sort({ transactionDate: -1, createdAt: -1 })
        .lean(),
      DocumentRecord.find({ partnerId: partner._id, isArchived: false })
        .sort({ createdAt: -1 })
        .lean(),
      ProfitAllocation.find({ 'shares.partnerId': partner._id })
        .sort({ allocationDate: -1 })
        .lean(),
    ]);

  const approvedTxns = transactions.filter((t) => t.approvalStatus === 'approved');
  const totalDepositsPaise = approvedTxns
    .filter((t) => t.direction === 'inflow')
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const totalWithdrawalsPaise = approvedTxns
    .filter((t) => t.direction === 'outflow')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  return {
    partner,
    accounts: {
      capital: capitalAccount,
      current: currentAccount,
      loan: loanAccount,
      expense: expenseAccount,
    },
    summary: {
      committedInitialCapitalPaise: partner.initialCapitalPaise,
      initialCapitalPaise: capitalAccount?.initialCapitalPaise || 0,
      additionalCapitalPaise: capitalAccount?.additionalCapitalPaise || 0,
      capitalWithdrawnPaise: capitalAccount?.capitalWithdrawnPaise || 0,
      currentCapitalBalancePaise: capitalAccount?.currentBalancePaise || 0,
      totalDepositsPaise,
      totalWithdrawalsPaise,
      totalLoansGivenPaise: loanAccount?.totalLoansGivenPaise || 0,
      totalLoanRepaidPaise: loanAccount?.totalLoanRepaidPaise || 0,
      outstandingLoanPaise: loanAccount?.outstandingLoanPaise || 0,
      personalDrawingsPaise: currentAccount?.personalDrawingsPaise || 0,
      temporaryFundsPaise: currentAccount?.temporaryFundsPaise || 0,
      profitAllocatedPaise: currentAccount?.profitAllocatedPaise || 0,
      lossAllocatedPaise: currentAccount?.lossAllocatedPaise || 0,
      currentAccountBalancePaise: currentAccount?.currentBalancePaise || 0,
      expenseReimbursedPaise: expenseAccount?.totalReimbursedPaise || 0,
      totalFinancialMovementPaise: totalDepositsPaise + totalWithdrawalsPaise,
    },
    transactions,
    documents,
    profitAllocations: profitAllocations.map((pa) => ({
      ...pa,
      partnerShare: pa.shares.find((s) => String(s.partnerId) === String(partner._id)),
    })),
  };
}
