import { Router } from 'express';
import { dashboard } from '../controllers/analyticsController';
import { requireAuth } from '../middleware/auth';

const r = Router();
r.get('/dashboard', requireAuth, dashboard);
export default r;
