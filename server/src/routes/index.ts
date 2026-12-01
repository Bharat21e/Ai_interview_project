import { Router } from 'express';
import admin from './adminRoutes';
import analytics from './analyticsRoutes';
import auth from './authRoutes';
import interviews from './interviewRoutes';

const api = Router();
api.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
api.use('/auth', auth);
api.use('/interviews', interviews);
api.use('/analytics', analytics);
api.use('/admin', admin);
export default api;
