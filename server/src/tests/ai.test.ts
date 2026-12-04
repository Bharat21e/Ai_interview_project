import { describe, expect, it } from 'vitest';
import { computeOverall, evaluateAnswer } from '../services/ai/answerEvaluator';
import { evaluationSchema, questionsSchema } from '../services/ai/aiSchemas';
import { generateQuestions } from '../services/ai/questionGenerator';
import { generateValidated, setProviderForTests } from '../services/ai/aiProvider';

describe('AI schemas (model output is untrusted)', () => {
  it('rejects scores outside 0-10', () => {
    const bad = {
      scores: { technicalAccuracy: 99, conceptUnderstanding: 1, problemSolving: 1, communication: 1, relevance: 1 },
      strengths: [], improvements: [], missingConcepts: [], improvedAnswer: 'x',
    };
    expect(evaluationSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects malformed question lists', () => {
    expect(questionsSchema.safeParse({ questions: [{ questionText: 'hi' }] }).success).toBe(false);
  });

  it('computes overall score on a 0-100 scale', () => {
    expect(computeOverall({ technicalAccuracy: 10, conceptUnderstanding: 10, problemSolving: 10, communication: 10, relevance: 10 })).toBe(100);
    expect(computeOverall({ technicalAccuracy: 5, conceptUnderstanding: 5, problemSolving: 5, communication: 5, relevance: 5 })).toBe(50);
  });
});

describe('Mock provider flow', () => {
  it('generates the requested number of valid questions', async () => {
    setProviderForTests(null);
    const qs = await generateQuestions({ role: 'React Developer', difficulty: 'beginner', interviewType: 'mixed', skills: [], count: 5 });
    expect(qs).toHaveLength(5);
    expect(qs[0].expectedConcepts.length).toBeGreaterThan(0);
  });

  it('scores a detailed answer higher than a vague one', async () => {
    const base = { role: 'JS Dev', difficulty: 'beginner', questionText: 'Explain let, const, var', expectedConcepts: ['scope', 'hoisting', 'reassignment'] };
    const good = await evaluateAnswer({ ...base, answerText: 'var is function scope and hoisting applies; let and const are block scope; const forbids reassignment. '.repeat(3) });
    const bad = await evaluateAnswer({ ...base, answerText: 'not sure' });
    expect(good.overallScore).toBeGreaterThan(bad.overallScore);
    expect(bad.missingConcepts.length).toBe(3);
  });

  it('gives up with a 502 AppError after bounded retries on invalid output', async () => {
    setProviderForTests({ name: 'broken', generateJson: async () => '{"nope":true}' });
    await expect(
      generateValidated({ task: 'summary', system: '', prompt: '', context: {} }, questionsSchema, 2),
    ).rejects.toMatchObject({ status: 502 });
    setProviderForTests(null);
  });
});

describe('Quota and outage handling', () => {
  it('falls back to the offline AI at once on a fatal 429 (no wasted retries)', async () => {
    let calls = 0;
    setProviderForTests({ name: 'gemini-like', generateJson: async () => { calls++; throw new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'); } });
    const qs = await generateQuestions({ role: 'React Developer', difficulty: 'beginner', interviewType: 'technical', skills: [], count: 3 });
    expect(calls).toBe(1);
    expect(qs).toHaveLength(3);
    setProviderForTests(null);
  });
});

describe('Feedback-at-the-end batch evaluation', () => {
  const items = [
    { id: '1', questionText: 'Explain let and var', expectedConcepts: ['scope', 'hoisting'], answerText: 'var has function scope and hoisting; let is block scoped.' },
    { id: '2', questionText: 'What is the virtual DOM', expectedConcepts: ['diffing', 'render'], answerText: 'not sure' },
    { id: '3', questionText: 'Explain the event loop', expectedConcepts: ['call stack', 'callback queue'], answerText: 'The call stack and the callback queue work together.' },
  ];

  it('evaluates all answers in ONE call', async () => {
    const { evaluateBatch } = await import('../services/ai/batchEvaluator');
    let calls = 0;
    const mock = new (await import('../services/ai/mockProvider')).MockProvider();
    setProviderForTests({ name: 'counting', generateJson: async (r) => { calls++; return mock.generateJson(r); } });
    const out = await evaluateBatch({ role: 'JS Dev', difficulty: 'beginner' }, items);
    expect(calls).toBe(1);
    expect(out.size).toBe(3);
    expect(out.get('1')!.overallScore).toBeGreaterThan(out.get('2')!.overallScore);
    setProviderForTests(null);
  });

  it('asks again only for answers the AI skipped, then stops', async () => {
    const { evaluateBatch } = await import('../services/ai/batchEvaluator');
    const mock = new (await import('../services/ai/mockProvider')).MockProvider();
    let calls = 0;
    setProviderForTests({
      name: 'forgetful',
      generateJson: async (r) => {
        calls++;
        const full = (await mock.generateJson(r)) as { evaluations: { id: string }[] };
        return calls === 1 ? { evaluations: full.evaluations.slice(0, 1) } : full; // first reply forgets items 2 and 3
      },
    });
    const out = await evaluateBatch({ role: 'JS Dev', difficulty: 'beginner' }, items);
    expect(calls).toBe(2);
    expect(out.size).toBe(3);
    setProviderForTests(null);
  });

  it('ignores ids the AI made up', async () => {
    const { evaluateBatch } = await import('../services/ai/batchEvaluator');
    const mock = new (await import('../services/ai/mockProvider')).MockProvider();
    setProviderForTests({
      name: 'liar',
      generateJson: async (r) => {
        const full = (await mock.generateJson(r)) as { evaluations: any[] };
        return { evaluations: [...full.evaluations, { ...full.evaluations[0], id: '999' }] };
      },
    });
    const out = await evaluateBatch({ role: 'JS Dev', difficulty: 'beginner' }, items);
    expect(out.has('999')).toBe(false);
    expect(out.size).toBe(3);
    setProviderForTests(null);
  });
});

describe('Full interview (theory + HR + behavioural + coding)', () => {
  it('plans 20 questions as 8 / 4 / 4 / 4 and always adds up', async () => {
    const { buildPlan } = await import('../utils/plan');
    expect(buildPlan('full', 20)).toEqual({ technical: 8, hr: 4, behavioural: 4, coding: 4 });
    for (let n = 1; n <= 20; n++) {
      const total = Object.values(buildPlan('full', n)).reduce((a, b) => a + (b ?? 0), 0);
      expect(total).toBe(n);
    }
  });

  it('offline AI builds all 20 questions in one request, including coding', async () => {
    setProviderForTests(null);
    const qs = await generateQuestions({ role: 'MERN Developer', difficulty: 'intermediate', interviewType: 'full', skills: [], count: 20 });
    const count = (t: string) => qs.filter((q) => q.questionType === t).length;
    expect(qs).toHaveLength(20);
    expect([count('technical'), count('hr'), count('behavioural'), count('coding')]).toEqual([8, 4, 4, 4]);
  });

  it('cache key ignores case, spacing and skill order', async () => {
    const { cacheKey } = await import('../services/interview/questionCacheService');
    const a = cacheKey({ role: ' React  Developer ', difficulty: 'beginner', interviewType: 'full', totalQuestions: 20, skills: ['React', 'Node'] });
    const b = cacheKey({ role: 'react developer', difficulty: 'beginner', interviewType: 'full', totalQuestions: 20, skills: ['node', 'react'] });
    expect(a).toBe(b);
  });
});