import { Router } from 'express';
import { listNotifications, markAllNotificationsRead, markNotificationRead, } from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
const router = Router();
router.use(authenticate);
router.get('/', listNotifications);
router.patch('/:id/read', markNotificationRead);
router.patch('/read-all', markAllNotificationsRead);
export default router;
//# sourceMappingURL=notificationRoutes.js.map