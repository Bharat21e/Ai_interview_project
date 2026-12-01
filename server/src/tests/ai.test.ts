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
