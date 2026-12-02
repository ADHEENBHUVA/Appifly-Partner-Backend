import mongoose from 'mongoose';
import { runInTransaction } from '../config/database.js';
import { Approval } from '../models/Approval.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { getNextSequence } from '../models/Counter.js';
import { Partner } from '../models/Partner.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { ProfitAllocation } from '../models/ProfitAllocation.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../utils/errors.js';
import { allocateByPercentages, formatINR, getFinancialYear } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';
import { createBalancedJournalEntry } from './ledgerService.js';
import { notifyUsers } from './notificationService.js';
export async function updatePartnerProfitPercentages(updates, allowDeviation, actor, meta = {}) {
    const settings = await CompanySettings.findOne();
    const deviationAllowed = allowDeviation && Boolean(settings?.accountingPolicy.allowProfitRatioDeviation);
    const totalPct = updates.reduce((s, u) => s + u.percentage, 0);
    if (!deviationAllowed && Math.abs(totalPct - 100) > 0.001) {
        throw new AppError(`Partner profit-sharing percentages must total 100% (currently ${totalPct.toFixed(2)}%)`, 400, 'INVALID_PROFIT_PERCENTAGE_SUM');
    }
    return runInTransaction(async (session) => {
        const updatedPartners = [];
        for (const item of updates) {
            const partner = await Partner.findById(item.partnerId).session(session || null);
            if (!partner)
                throw new AppError(`Partner ${item.partnerId} not found`, 404, 'PARTNER_NOT_FOUND');
            const prev = partner.partnershipPercentage;
            partner.partnershipPercentage = item.percentage;
            await partner.save({ session: session || undefined });
            updatedPartners.push({ partnerId: partner._id, name: partner.name, prev, next: item.percentage });
        }
        await recordAuditLog({
            module: 'profitLoss',
            action: 'update',
            entityType: 'Partner',
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: { ratios: updatedPartners, totalPct },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return updatedPartners;
    });
}
export async function createAndPostProfitLossAllocation(input, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const settings = await CompanySettings.findOne().session(session || null);
        const activePartners = await Partner.find({ status: 'active' }).sort({ partnerCode: 1 }).session(session || null);
        if (activePartners.length === 0) {
            throw new AppError('No active partners found for allocation', 400, 'NO_ACTIVE_PARTNERS');
        }
        const shareInput = input.customShares && input.customShares.length > 0
            ? input.customShares.map((s) => {
                const p = activePartners.find((ap) => String(ap._id) === s.partnerId);
                if (!p)
                    throw new AppError(`Partner ${s.partnerId} is not active`, 400, 'PARTNER_INACTIVE');
                return { id: String(p._id), name: p.name, percentage: s.percentage };
            })
            : activePartners.map((p) => ({
                id: String(p._id),
                name: p.name,
                percentage: p.partnershipPercentage,
            }));
        const totalPct = shareInput.reduce((s, x) => s + x.percentage, 0);
        const allowDev = Boolean(settings?.accountingPolicy.allowProfitRatioDeviation);
        if (!allowDev && Math.abs(totalPct - 100) > 0.001) {
            throw new AppError(`Profit/Loss allocation percentages must equal 100% (currently ${totalPct.toFixed(2)}%)`, 400, 'INVALID_PROFIT_PERCENTAGE_SUM');
        }
        const allocDate = new Date(input.allocationDate);
        const fy = input.financialYear || getFinancialYear(allocDate);
        const signedTotal = input.allocationType === 'profit' ? input.totalAmountPaise : -input.totalAmountPaise;
        const allocated = allocateByPercentages(signedTotal, shareInput.map((s) => ({ id: s.id, percentage: s.percentage })));
        const seq = await getNextSequence(`pnl_${fy}`, session);
        const allocationNumber = `PNL-${fy}-${String(seq).padStart(4, '0')}`;
        const approvedNow = input.autoApprove && actor.canApprove;
        const shares = allocated.map((a) => {
            const metaPartner = shareInput.find((s) => s.id === a.id);
            return {
                partnerId: new mongoose.Types.ObjectId(a.id),
                partnerName: metaPartner.name,
                percentage: a.percentage,
                allocatedAmountPaise: a.amountPaise,
            };
        });
        const [allocation] = await ProfitAllocation.create([
            {
                allocationNumber,
                financialYear: fy,
                allocationType: input.allocationType,
                allocationDate: allocDate,
                totalAmountPaise: input.totalAmountPaise,
                description: input.description,
                notes: input.notes,
                allowRatioDeviation: allowDev,
                shares,
                approvalStatus: approvedNow ? 'approved' : 'pending',
                createdBy: actor._id,
                approvedBy: approvedNow ? actor._id : undefined,
                approvedAt: approvedNow ? new Date() : undefined,
            },
        ], { session: session || undefined });
        if (approvedNow) {
            await postProfitAllocationToLedgers(allocation._id.toString(), actor, session);
        }
        else {
            await Approval.create([
                {
                    entityType: 'ProfitAllocation',
                    entityId: allocation._id,
                    actionType: `${input.allocationType === 'profit' ? 'Profit' : 'Loss'} Allocation`,
                    amountPaise: input.totalAmountPaise,
                    summary: `${allocationNumber}: ${input.allocationType.toUpperCase()} allocation of ${formatINR(input.totalAmountPaise)} for FY ${fy}`,
                    status: 'pending',
                    requestedBy: actor._id,
                },
            ], { session: session || undefined });
        }
        await recordAuditLog({
            module: 'profitLoss',
            action: 'create',
            entityType: 'ProfitAllocation',
            entityId: allocation._id,
            entityRef: allocation.allocationNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                allocationType: input.allocationType,
                totalAmountPaise: input.totalAmountPaise,
                financialYear: fy,
                approvalStatus: approvedNow ? 'approved' : 'pending',
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return ProfitAllocation.findById(allocation._id).session(session || null);
    });
}
export async function postProfitAllocationToLedgers(allocationId, actor, existingSession) {
    const exec = async (session) => {
        const allocation = await ProfitAllocation.findById(allocationId).session(session || null);
        if (!allocation)
            throw new AppError('Profit allocation not found', 404, 'ALLOCATION_NOT_FOUND');
        const journalLines = [];
        const isProfit = allocation.allocationType === 'profit';
        // Reserve line
        journalLines.push({
            accountCode: 'PNL-RESERVE',
            accountName: 'Distributable Business Profit & Loss Reserve',
            accountType: 'Equity',
            debitPaise: isProfit ? allocation.totalAmountPaise : 0,
            creditPaise: isProfit ? 0 : allocation.totalAmountPaise,
            narration: `${allocation.allocationNumber} ${allocation.allocationType} allocation`,
        });
        for (const share of allocation.shares) {
            const absAmount = Math.abs(share.allocatedAmountPaise);
            if (absAmount === 0)
                continue;
            const cur = await PartnerCurrentAccount.findOne({ partnerId: share.partnerId }).session(session || null);
            if (!cur)
                throw new AppError(`Current account missing for ${share.partnerName}`, 404, 'LEDGER_NOT_FOUND');
            if (isProfit) {
                cur.profitAllocatedPaise += absAmount;
                cur.currentBalancePaise += absAmount;
            }
            else {
                cur.lossAllocatedPaise += absAmount;
                cur.currentBalancePaise -= absAmount;
            }
            cur.lastTransactionAt = allocation.allocationDate;
            await cur.save({ session: session || undefined });
            const seq = await getNextSequence(`txn_${allocation.financialYear}`, session);
            const txnNumber = `TXN-${allocation.financialYear}-${String(seq).padStart(5, '0')}`;
            const [txn] = await Transaction.create([
                {
                    transactionNumber: txnNumber,
                    direction: 'allocation',
                    type: isProfit ? 'Profit Allocation' : 'Loss Allocation',
                    category: isProfit ? 'Profit Share' : 'Loss Share',
                    partnerId: share.partnerId,
                    amountPaise: absAmount,
                    transactionDate: allocation.allocationDate,
                    financialYear: allocation.financialYear,
                    paymentMethod: 'Other',
                    description: `${allocation.allocationNumber} (${share.percentage}%): ${allocation.description}`,
                    approvalStatus: 'approved',
                    requiresApproval: false,
                    profitAllocationId: allocation._id,
                    createdBy: actor._id,
                    approvedBy: actor._id,
                    approvedAt: new Date(),
                },
            ], { session: session || undefined });
            share.transactionId = txn._id;
            journalLines.push({
                accountCode: cur.accountCode,
                accountName: `${share.partnerName} - Current / P&L Account`,
                accountType: 'Equity',
                partnerId: share.partnerId,
                debitPaise: isProfit ? 0 : absAmount,
                creditPaise: isProfit ? absAmount : 0,
                narration: `${share.percentage}% ${allocation.allocationType} share`,
            });
        }
        const entry = await createBalancedJournalEntry({
            entryDate: allocation.allocationDate,
            financialYear: allocation.financialYear,
            profitAllocationId: allocation._id,
            description: `${allocation.allocationNumber} - ${allocation.description}`,
            createdBy: actor._id,
            lines: journalLines,
        }, session);
        allocation.journalEntryId = entry._id;
        allocation.approvalStatus = 'approved';
        allocation.approvedBy = actor._id;
        allocation.approvedAt = new Date();
        await allocation.save({ session: session || undefined });
        for (const share of allocation.shares) {
            if (share.transactionId) {
                await Transaction.findByIdAndUpdate(share.transactionId, { journalEntryId: entry._id }, { session: session || undefined });
            }
        }
        await notifyUsers({
            type: 'profit_allocated',
            title: `${isProfit ? 'Profit' : 'Loss'} Allocated: ${allocation.allocationNumber}`,
            message: `${formatINR(allocation.totalAmountPaise)} distributed across ${allocation.shares.length} partners for FY ${allocation.financialYear}.`,
            entityType: 'ProfitAllocation',
            entityId: allocation._id,
            session,
        });
        return allocation;
    };
    if (existingSession !== undefined) {
        return exec(existingSession);
    }
    return runInTransaction(exec);
}
//# sourceMappingURL=profitLossService.js.map