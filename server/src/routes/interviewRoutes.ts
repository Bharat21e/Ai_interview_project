import { Router } from 'express';
import * as c from '../controllers/interviewController';
import { requireAuth } from '../middleware/auth';
import { aiLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { answerSchema, createInterviewSchema, idParam, nextSchema, submitAllSchema } from '../validators/schemas';

const r = Router();
r.use(requireAuth); // every interview route is protected

r.get('/', c.list);
r.post('/', validate(createInterviewSchema), c.create);
r.get('/:id', validate(idParam, 'params'), c.getOne);
r.post('/:id/start', aiLimiter, validate(idParam, 'params'), c.start);
r.post('/:id/answer', aiLimiter, validate(idParam, 'params'), validate(answerSchema), c.answer);
r.post('/:id/next', aiLimiter, validate(idParam, 'params'), validate(nextSchema), c.next);
r.post('/:id/submit-all', aiLimiter, validate(idParam, 'params'), validate(submitAllSchema), c.submitAll);
r.post('/:id/complete', validate(idParam, 'params'), c.complete);
r.get('/:id/report', validate(idParam, 'params'), c.report);
export default r;