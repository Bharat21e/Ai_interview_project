import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParam = z.object({ id: objectId });

const skills = z.array(z.string().trim().min(1).max(200)).max(15);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  targetRole: z.string().trim().max(80).default(''),
  experienceLevel: z.enum(['fresher', 'junior', 'mid', 'senior']).default('fresher'),
  skills: skills.default([]),
});

export const createInterviewSchema = z.object({
  role: z.string().trim().min(2).max(80),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  interviewType: z.enum(['technical', 'hr', 'behavioural', 'mixed', 'full']),
  duration: z.coerce.number().int().min(5).max(120),
  totalQuestions: z.coerce.number().int().min(1).max(20),
  evaluationMode: z.enum(['live', 'end']).default('end'),
  skills: skills.default([]),
  resumeContext: z.string().max(5000).optional().default(''),
});

export const answerSchema = z
  .object({
    questionId: objectId,
    answerText: z.string().max(5000).default(''),
    answerMode: z.enum(['text', 'voice']).default('text'),
    duration: z.coerce.number().int().min(0).max(3600).default(0),
    skipped: z.boolean().default(false),
  })
  .refine((v) => v.skipped || v.answerText.trim().length > 0, {
    message: 'Answer cannot be empty (or mark the question as skipped)',
    path: ['answerText'],
  });

/** All answers of the interview, sent together in ONE request when the candidate finishes ("feedback at the end" mode). */
export const submitAllSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectId,
        answerText: z.string().max(5000).default(''),
        answerMode: z.enum(['text', 'voice']).default('text'),
        duration: z.coerce.number().int().min(0).max(7200).default(0),
        skipped: z.boolean().default(false),
      }),
    )
    .max(40),
});

export const nextSchema = z.object({ followUp: z.boolean().default(false) });

export const adminUserQuery = z.object({ search: z.string().trim().max(80).optional() });

export const adminUpdateUserSchema = z
  .object({ role: z.enum(['user', 'admin']).optional(), isActive: z.boolean().optional() })
  .refine((v) => v.role !== undefined || v.isActive !== undefined, { message: 'Nothing to update' });
