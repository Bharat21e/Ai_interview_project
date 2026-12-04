import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app';

describe('API basics (no database needed)', () => {
  it('health check works', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/interviews')).status).toBe(401);
    expect((await request(app).get('/api/analytics/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    expect((await request(app).patch('/api/admin/users/507f1f77bcf86cd799439011').send({ role: 'admin' })).status).toBe(401);
  });

  it('protects the submit-all route and validates its body', async () => {
    expect((await request(app).post('/api/interviews/507f1f77bcf86cd799439011/submit-all').send({ answers: [] })).status).toBe(401);
    const { submitAllSchema } = await import('../validators/schemas');
    expect(submitAllSchema.safeParse({ answers: [{ questionId: '507f1f77bcf86cd799439011', answerText: 'x' }] }).success).toBe(true);
    expect(submitAllSchema.safeParse({ answers: [{ questionId: 'bad' }] }).success).toBe(false);
  });

  it('validates registration input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details).toBeDefined();
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
  });
});