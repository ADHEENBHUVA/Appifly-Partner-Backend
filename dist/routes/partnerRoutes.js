import { Router } from 'express';
import { createPartner, deletePartner, getPartner, listPartners, permanentDeletePartner, restorePartner, updatePartner, } from '../controllers/partnerController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPartnerSchema, updatePartnerSchema } from '../validators/partnerValidators.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('partners', 'view'), listPartners);
router.get('/:id', requirePermission('partners', 'view'), getPartner);
router.post('/', requirePermission('partners', 'create'), validateBody(createPartnerSchema), createPartner);
router.patch('/:id', requirePermission('partners', 'edit'), validateBody(updatePartnerSchema), updatePartner);
router.delete('/:id', requirePermission('partners', 'edit'), deletePartner);
router.delete('/:id/permanent', requirePermission('partners', 'edit'), permanentDeletePartner);
router.post('/:id/restore', requirePermission('partners', 'edit'), restorePartner);
export default router;
//# sourceMappingURL=partnerRoutes.js.map