import { Router } from 'express';
import { createUser, listUsers, updateUser } from '../controllers/userController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createUserSchema, updateUserSchema } from '../validators/authValidators.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('users', 'view'), listUsers);
router.post('/', requirePermission('users', 'create'), validateBody(createUserSchema), createUser);
router.patch('/:id', requirePermission('users', 'edit'), validateBody(updateUserSchema), updateUser);
export default router;
//# sourceMappingURL=userRoutes.js.map