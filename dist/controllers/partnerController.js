import { Approval } from '../models/Approval.js';
import { DocumentRecord } from '../models/Document.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { JournalEntryLine } from '../models/JournalEntryLine.js';
import { Partner } from '../models/Partner.js';
import { PartnerCapitalAccount } from '../models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { PartnerExpenseAccount } from '../models/PartnerExpenseAccount.js';
import { PartnerLoanAccount } from '../models/PartnerLoanAccount.js';
import { ProfitAllocation } from '../models/ProfitAllocation.js';
import { Transaction } from '../models/Transaction.js';
import { recordAuditLog } from '../services/auditService.js';
import { postDepositTransaction } from '../services/ledgerService.js';
import { createPartnerRecord, getPartnerWithAccounts } from '../services/partnerService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';
export const listPartners = asyncHandler(async (req, res) => {
    const { status, search, trashed } = req.query;
    const filter = {
        isDeleted: trashed === 'true' ? true : { $ne: true },
    };
    if (status)
        filter.status = status;
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { partnerCode: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
        ];
    }
    const partners = await Partner.find(filter).sort({ partnerCode: 1 }).lean();
    const partnerIds = partners.map((p) => p._id);
    const [capitals, currents, loans, expenses] = await Promise.all([
        PartnerCapitalAccount.find({ partnerId: { $in: partnerIds } }).lean(),
        PartnerCurrentAccount.find({ partnerId: { $in: partnerIds } }).lean(),
        PartnerLoanAccount.find({ partnerId: { $in: partnerIds } }).lean(),
        PartnerExpenseAccount.find({ partnerId: { $in: partnerIds } }).lean(),
    ]);
    const capMap = new Map(capitals.map((c) => [String(c.partnerId), c]));
    const curMap = new Map(currents.map((c) => [String(c.partnerId), c]));
    const loanMap = new Map(loans.map((l) => [String(l.partnerId), l]));
    const expMap = new Map(expenses.map((e) => [String(e.partnerId), e]));
    const data = partners.map((p) => {
        const id = String(p._id);
        const cap = capMap.get(id);
        const cur = curMap.get(id);
        const loan = loanMap.get(id);
        const exp = expMap.get(id);
        return {
            ...p,
            accounts: {
                capitalBalancePaise: cap?.currentBalancePaise || 0,
                initialCapitalFundedPaise: cap?.initialCapitalPaise || 0,
                additionalCapitalPaise: cap?.additionalCapitalPaise || 0,
                currentBalancePaise: cur?.currentBalancePaise || 0,
                outstandingLoanPaise: loan?.outstandingLoanPaise || 0,
                totalLoansGivenPaise: loan?.totalLoansGivenPaise || 0,
                profitAllocatedPaise: cur?.profitAllocatedPaise || 0,
                lossAllocatedPaise: cur?.lossAllocatedPaise || 0,
                expenseReimbursedPaise: exp?.totalReimbursedPaise || 0,
            },
        };
    });
    res.json({ success: true, data });
});
export const getPartner = asyncHandler(async (req, res) => {
    const details = await getPartnerWithAccounts(String(req.params.id));
    res.json({ success: true, data: details });
});
export const createPartner = asyncHandler(async (req, res) => {
    const body = req.body;
    const partner = await createPartnerRecord(body, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    if (body.fundInitialCapitalNow && body.initialCapitalRupees > 0) {
        if (!body.initialPaymentMethod) {
            throw new AppError('Initial payment method is required when funding initial capital immediately', 400, 'PAYMENT_METHOD_REQUIRED');
        }
        await postDepositTransaction({
            partnerId: partner._id.toString(),
            amountPaise: toPaise(body.initialCapitalRupees),
            depositDate: body.joiningDate,
            paymentMethod: body.initialPaymentMethod,
            bankAccountId: body.initialBankAccountId,
            cashAccountId: body.initialCashAccountId,
            referenceNumber: body.initialReferenceNumber,
            category: 'Initial Capital',
            description: `Initial capital contribution by ${partner.name}`,
        }, { _id: req.user._id, name: req.user.name, role: req.user.role }, { ip: req.ip, userAgent: req.headers['user-agent'] });
    }
    const full = await getPartnerWithAccounts(partner._id.toString());
    res.status(201).json({ success: true, data: full });
});
export const updatePartner = asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner)
        throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    const previousValues = partner.toObject();
    const body = req.body;
    if (body.email && body.email.toLowerCase().trim() !== partner.email) {
        const dup = await Partner.findOne({
            email: body.email.toLowerCase().trim(),
            _id: { $ne: partner._id },
        });
        if (dup)
            throw new AppError('Email already used by another partner', 409, 'PARTNER_EMAIL_EXISTS');
        partner.email = body.email.toLowerCase().trim();
    }
    if (body.name !== undefined)
        partner.name = body.name;
    if (body.profilePhotoUrl !== undefined)
        partner.profilePhotoUrl = body.profilePhotoUrl;
    if (body.mobile !== undefined)
        partner.mobile = body.mobile;
    if (body.address !== undefined)
        partner.address = body.address;
    if (body.joiningDate !== undefined)
        partner.joiningDate = new Date(body.joiningDate);
    if (body.initialCapitalRupees !== undefined) {
        partner.initialCapitalPaise = toPaise(body.initialCapitalRupees);
    }
    if (body.partnershipPercentage !== undefined) {
        partner.partnershipPercentage = body.partnershipPercentage;
    }
    if (body.bankDetails !== undefined)
        partner.bankDetails = body.bankDetails;
    if (body.panNumber !== undefined)
        partner.panNumber = body.panNumber;
    if (body.status !== undefined)
        partner.status = body.status;
    if (body.notes !== undefined)
        partner.notes = body.notes;
    await partner.save();
    await recordAuditLog({
        module: 'partners',
        action: 'update',
        entityType: 'Partner',
        entityId: partner._id,
        entityRef: partner.partnerCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        previousValues,
        updatedValues: partner.toObject(),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: partner });
});
export const deletePartner = asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner)
        throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    if (partner.isDeleted) {
        throw new AppError('Partner is already in Trash', 400, 'ALREADY_TRASHED');
    }
    partner.isDeleted = true;
    partner.deletedAt = new Date();
    partner.deletedBy = req.user._id;
    await partner.save();
    await recordAuditLog({
        module: 'partners',
        action: 'update',
        entityType: 'Partner',
        entityId: partner._id,
        entityRef: partner.partnerCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        previousValues: { isDeleted: false },
        updatedValues: { isDeleted: true, deletedAt: partner.deletedAt },
        reason: 'Moved partner to Trash',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({
        success: true,
        data: {
            trashed: true,
            message: 'Partner moved to Trash. All financial records are preserved.',
        },
    });
});
export const restorePartner = asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner)
        throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    if (!partner.isDeleted) {
        throw new AppError('Partner is not in Trash', 400, 'NOT_TRASHED');
    }
    partner.isDeleted = false;
    partner.deletedAt = undefined;
    partner.deletedBy = undefined;
    await partner.save();
    await recordAuditLog({
        module: 'partners',
        action: 'update',
        entityType: 'Partner',
        entityId: partner._id,
        entityRef: partner.partnerCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        previousValues: { isDeleted: true },
        updatedValues: { isDeleted: false },
        reason: 'Restored partner from Trash',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({
        success: true,
        data: partner,
    });
});
export const permanentDeletePartner = asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner)
        throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    const txns = await Transaction.find({ partnerId: partner._id }).select('_id journalEntryId').lean();
    const txnIds = txns.map((t) => t._id);
    const journalIds = txns.map((t) => t.journalEntryId).filter(Boolean);
    await Promise.all([
        Transaction.deleteMany({ partnerId: partner._id }),
        JournalEntryLine.deleteMany({
            $or: [{ partnerId: partner._id }, { transactionId: { $in: txnIds } }],
        }),
        journalIds.length > 0 ? JournalEntry.deleteMany({ _id: { $in: journalIds } }) : Promise.resolve(),
        Approval.deleteMany({ partnerId: partner._id }),
        DocumentRecord.deleteMany({ partnerId: partner._id }),
        PartnerCapitalAccount.deleteOne({ partnerId: partner._id }),
        PartnerCurrentAccount.deleteOne({ partnerId: partner._id }),
        PartnerLoanAccount.deleteOne({ partnerId: partner._id }),
        PartnerExpenseAccount.deleteOne({ partnerId: partner._id }),
        ProfitAllocation.updateMany({ 'shares.partnerId': partner._id }, { $pull: { shares: { partnerId: partner._id } } }).then(() => ProfitAllocation.deleteMany({ shares: { $size: 0 } })),
        Partner.deleteOne({ _id: partner._id }),
    ]);
    await recordAuditLog({
        module: 'partners',
        action: 'update',
        entityType: 'Partner',
        entityId: partner._id,
        entityRef: partner.partnerCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        previousValues: { name: partner.name, email: partner.email, deletedTransactions: txnIds.length },
        reason: 'Permanently deleted partner and all associated records from Trash',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({
        success: true,
        data: { message: 'Partner and all associated data permanently deleted.' },
    });
});
//# sourceMappingURL=partnerController.js.map