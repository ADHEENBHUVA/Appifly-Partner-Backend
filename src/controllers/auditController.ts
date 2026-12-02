import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/errors.js';

export const listAuditLogs = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { module, action, actorId, search, startDate, endDate, page = '1', limit = '100' } =
    req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = {};
  if (module) filter.module = module;
  if (action) filter.action = action;
  if (actorId) filter.actorId = actorId;
  if (search) {
    const regex = { $regex: search, $options: 'i' };
    filter.$or = [
      { actorName: regex },
      { actorEmail: regex },
      { entityRef: regex },
      { reason: regex },
      { module: regex },
    ];
  }
  if (startDate || endDate) {
    const range: Record<string, Date> = {};
    if (startDate) range.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
    filter.createdAt = range;
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 100));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, actors] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    AuditLog.countDocuments(filter),
    User.find().select('_id name email role isActive').sort({ name: 1 }).lean(),
  ]);

  const enriched = items.map((item) => {
    const populated = item.actorId as unknown as {
      _id?: string;
      name?: string;
      email?: string;
      role?: string;
    } | null;
    return {
      ...item,
      actorId: populated?._id || item.actorId,
      actorEmail: item.actorEmail || populated?.email || '-',
    };
  });

  res.json({
    success: true,
    data: enriched,
    actors,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});
