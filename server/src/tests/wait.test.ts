import { describe, expect, it } from 'vitest';
import { generateQuestions } from '../services/ai/questionGenerator';
import { generateWithSource, setProviderForTests } from '../services/ai/aiProvider';
import { summarySchema } from '../services/ai/aiSchemas';

const oneQuestion = { questions: [{ questionText: 'What is a closure?', topic: 'JavaScript', questionType: 'technical', expectedConcepts: ['scope'] }] };
const cfg = { role: 'JS Developer', difficulty: 'beginner', interviewType: 'technical', skills: [], count: 1 };

describe('ONE request, then wait (no repeated requests)', () => {
  it('sends a single request and waits for a slow answer', async () => {
    let calls = 0;
    setProviderForTests({ name: 'gemini-like', generateJson: async () => { calls++; await new Promise((r) => setTimeout(r, 300)); return oneQuestion; } });
    const qs = await generateQuestions(cfg);
    expect(calls).toBe(1);
    expect(qs[0].questionText).toBe('What is a closure?');
    setProviderForTests(null);
  });

  it('questions: if the AI never answers, it fails with a "try again" error and does NOT use the offline AI', async () => {
    let calls = 0;
    setProviderForTests({ name: 'stuck', generateJson: () => { calls++; return new Promise(() => {}); } });
    await expect(
      generateWithSource({ task: 'questions', system: '', prompt: '', context: cfg, timeoutMs: 120, noFallback: true }, summarySchema),
    ).rejects.toMatchObject({ status: 504, message: expect.stringContaining('try again') });
    expect(calls).toBe(1);
    setProviderForTests(null);
  });

  it('questions: if the AI returns an error, still only one request and a "try again" error', async () => {
    let calls = 0;
    setProviderForTests({ name: 'gemini-like', generateJson: async () => { calls++; throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'); } });
    await expect(generateQuestions(cfg)).rejects.toMatchObject({ status: 502 });
    expect(calls).toBe(1);
    setProviderForTests(null);
  });

  it('other tasks (e.g. evaluation) still fall back to the offline AI after the single request', async () => {
    let calls = 0;
    setProviderForTests({ name: 'gemini-like', generateJson: async () => { calls++; throw new Error('{"error":{"code":503}}'); } });
    const out = await generateWithSource({ task: 'summary', system: '', prompt: '', context: { role: 'X', overallScore: 50 } }, summarySchema);
    expect(calls).toBe(1);
    expect(out.source).toBe('fallback');
    setProviderForTests(null);
  });
});