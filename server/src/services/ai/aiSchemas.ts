import { z } from 'zod';

// Everything the AI returns is untrusted. These schemas are the gatekeeper.
const level = z.enum(['beginner', 'intermediate', 'advanced']);
const concepts = z.array(z.string().trim().min(1).max(100)).min(1).max(10);
const score = z.number().min(0).max(10);
const textList = z.array(z.string().trim().min(1).max(500)).max(8);

export const questionsSchema = z.object({
  questions: z
    .array(
      z.object({
        questionText: z.string().trim().min(5).max(600),
        topic: z.string().trim().min(1).max(80),
        difficulty: level.optional(),
        questionType: z.enum(['technical', 'hr', 'behavioural', 'coding']),
        expectedConcepts: concepts,
      }),
    )
    .min(1)
    .max(25),
});

export const evaluationSchema = z.object({
  scores: z.object({
    technicalAccuracy: score,
    conceptUnderstanding: score,
    problemSolving: score,
    communication: score,
    relevance: score,
  }),
  strengths: textList,
  improvements: textList,
  missingConcepts: textList,
  improvedAnswer: z.string().trim().min(1).max(4000),
});

export const followUpSchema = z.object({
  questionText: z.string().trim().min(5).max(600),
  expectedConcepts: concepts,
});

export const summarySchema = z.object({ summary: z.string().trim().min(10).max(1500) });

export type GeneratedQuestion = z.infer<typeof questionsSchema>['questions'][number];
export type EvaluationResult = z.infer<typeof evaluationSchema>;

// One AI call evaluates many answers. The id is a short label we sent ("1", "2", ...), never a database id.
export const batchEvaluationSchema = z.object({
  evaluations: z
    .array(evaluationSchema.extend({ id: z.union([z.string(), z.number()]).transform(String) }))
    .min(1)
    .max(40),
});
