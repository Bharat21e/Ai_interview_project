import { Router } from 'express';
import * as c from '../controllers/authController';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { loginSchema, profileSchema, registerSchema } from '../validators/schemas';

const r = Router();
r.post('/register', authLimiter, validate(registerSchema), c.register);
r.post('/login', authLimiter, validate(loginSchema), c.login);
r.post('/logout', c.logout);
r.get('/me', requireAuth, c.me);
r.put('/me', requireAuth, validate(profileSchema), c.updateProfile);
export default r;
