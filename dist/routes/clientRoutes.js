import { Router } from 'express';
import { archiveClient, createClient, createClientSchema, createFollowUp, createFollowUpSchema, getClientById, listClients, listFollowUps, updateClient, } from '../controllers/clientController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('clients', 'view'), listClients);
router.get('/follow-ups', requirePermission('clients', 'view'), listFollowUps);
router.post('/follow-ups', requirePermission('clients', 'create'), validateBody(createFollowUpSchema), createFollowUp);
router.get('/:id', requirePermission('clients', 'view'), getClientById);
router.post('/', requirePermission('clients', 'create'), validateBody(createClientSchema), createClient);
router.patch('/:id', requirePermission('clients', 'edit'), updateClient);
router.post('/:id/archive', requirePermission('clients', 'edit'), archiveClient);
export default router;
//# sourceMappingURL=clientRoutes.js.map