import { Router } from 'express';
import { changePassword, getMe, login, logout, refresh } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { changePasswordSchema, loginSchema, refreshSchema } from '../validators/authValidators.js';
const router = Router();
router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.post('/refresh', authRateLimiter, validateBody(refreshSchema), refresh);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, validateBody(changePasswordSchema), changePassword);
export default router;
//# sourceMappingURL=authRoutes.js.map