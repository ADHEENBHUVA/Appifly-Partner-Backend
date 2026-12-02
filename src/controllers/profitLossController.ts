import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { Approval } from '../models/Approval.js';
import { Partner } from '../models/Partner.js';
import { ProfitAllocation } from '../models/ProfitAllocation.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  createAndPostProfitLossAllocation,
  postProfitAllocationToLedgers,
  updatePartnerProfitPercentages,
} from '../services/profitLossService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';

export const updateProfitPercentagesSchema = z.object({
  allowDeviation: z.boolean().optional().default(false),
  ratios: z
    .array(
      z.object({
        partnerId: z.string().min(1),
        percentage: z.coerce.number().min(0).max(100),
      }),
    )
    .min(1),
});

export const createProfitAllocationSchema = z.object({
  allocationType: z.enum(['profit', 'loss']),
  totalAmountRupees: z.coerce.number().positive(),
  allocationDate: z.string().min(1),
  financialYear: z.string().optional(),
  description: z.string().trim().min(3).max(500),
  notes: z.string().trim().max(1000).optional(),
  customShares: z
    .array(
      z.object({
        partnerId: z.string().min(1),
        percentage: z.coerce.number().min(0).max(100),
      }),
    )
    .optional(),
  autoApprove: z.boolean().optional().default(true),
});

export const listProfitAllocations = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { financialYear, allocationType } = req.query as Record<string, string | undefined>;
    const filter: Record<string, unknown> = {};
    if (financialYear) filter.financialYear = financialYear;
    if (allocationType) filter.allocationType = allocationType;

    const [allocations, activePartners] = await Promise.all([
      ProfitAllocation.find(filter)
        .populate('createdBy', 'name role')
        .populate('approvedBy', 'name role')
        .sort({ allocationDate: -1, createdAt: -1 })
        .lean(),
      Partner.find({ isDeleted: { $ne: true } }).select('_id').lean(),
    ]);

    const visiblePartnerIds = new Set(activePartners.map((p) => String(p._id)));
    const filtered = allocations
      .map((alloc) => ({
        ...alloc,
        shares: alloc.shares.filter((s) => visiblePartnerIds.has(String(s.partnerId))),
      }))
      .filter((alloc) => alloc.shares.length > 0);

    res.json({ success: true, data: filtered });
  },
);

export const updateProfitPercentages = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const data = await updatePartnerProfitPercentages(
      req.body.ratios,
      Boolean(req.body.allowDeviation),
      { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
      { ip: req.ip, userAgent: req.headers['user-agent'] },
    );
    res.json({ success: true, data });
  },
);

export const createProfitAllocation = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const canApprove = req.permissions?.profitLoss?.approve === true;
    const data = await createAndPostProfitLossAllocation(
      {
        allocationType: req.body.allocationType,
        totalAmountPaise: toPaise(req.body.totalAmountRupees),
        allocationDate: req.body.allocationDate,
        financialYear: req.body.financialYear,
        description: req.body.description,
        notes: req.body.notes,
        customShares: req.body.customShares,
        autoApprove: Boolean(req.body.autoApprove),
      },
      { _id: req.user!._id, name: req.user!.name, role: req.user!.role, canApprove },
      { ip: req.ip, userAgent: req.headers['user-agent'] },
    );
    res.status(201).json({ success: true, data });
  },
);

export const approveProfitAllocation = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const allocation = await ProfitAllocation.findById(req.params.id);
    if (!allocation) throw new AppError('Profit allocation not found', 404, 'ALLOCATION_NOT_FOUND');
    if (allocation.approvalStatus !== 'pending') {
      throw new AppError('Allocation is not pending approval', 400, 'INVALID_STATUS');
    }

    const updated = await postProfitAllocationToLedgers(allocation._id.toString(), {
      _id: req.user!._id,
      name: req.user!.name,
      role: req.user!.role,
    });

    await Approval.findOneAndUpdate(
      { entityType: 'ProfitAllocation', entityId: allocation._id, status: 'pending' },
      { status: 'approved', reviewedBy: req.user!._id, reviewedAt: new Date() },
    );

    await recordAuditLog({
      module: 'profitLoss',
      action: 'approve',
      entityType: 'ProfitAllocation',
      entityId: allocation._id,
      entityRef: allocation.allocationNumber,
      actorId: req.user!._id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, data: updated });
  },
);
