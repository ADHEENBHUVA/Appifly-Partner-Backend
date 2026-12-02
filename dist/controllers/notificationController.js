import { Notification } from '../models/Notification.js';
import { asyncHandler } from '../utils/errors.js';
const ALLOWED_NOTIFICATION_TYPES = [
    'deposit_recorded',
    'withdrawal_requested',
    'withdrawal_approved',
    'client_payment_received',
];
export const listNotifications = asyncHandler(async (req, res) => {
    const filter = {
        userId: req.user._id,
        isRead: false,
        type: { $in: ALLOWED_NOTIFICATION_TYPES },
    };
    const [items, unreadCount] = await Promise.all([
        Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
        Notification.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, unreadCount } });
});
export const markNotificationRead = asyncHandler(async (req, res) => {
    await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { isRead: true, readAt: new Date() });
    res.json({ success: true });
});
export const markAllNotificationsRead = asyncHandler(async (req, res) => {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true, readAt: new Date() });
    res.json({ success: true });
});
//# sourceMappingURL=notificationController.js.map