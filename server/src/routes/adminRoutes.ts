import { Router } from 'express';
import * as c from '../controllers/adminController';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { adminUpdateUserSchema, adminUserQuery, idParam } from '../validators/schemas';

const r = Router();
r.use(requireAuth, requireAdmin); // every admin route needs a logged-in admin

r.get('/stats', c.stats);
r.get('/users', validate(adminUserQuery, 'query'), c.listUsers);
r.patch('/users/:id', validate(idParam, 'params'), validate(adminUpdateUserSchema), c.updateUser);
r.get('/interviews', c.listInterviews);
r.get('/usage', c.usage);
export default r;
