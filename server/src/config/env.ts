import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/interviewai'),
  JWT_SECRET: z.string().min(16).default('dev-only-secret-change-me-please'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  AI_PROVIDER: z.enum(['gemini', 'mock']).optional().or(z.literal('').transform(() => undefined)),
  // Longest an AI request may take in total (including retries) before the offline AI takes over
  // How long to keep waiting/retrying for the interview QUESTIONS before switching to the offline AI (default 200 s)
  AI_QUESTIONS_WAIT_MS: z.coerce.number().min(10000).max(300000).default(60000),
  // How many times to ask for the questions. 1 = a single request that we simply wait for (no repeated requests)
  // Optional speed-up for Gemini 2.5+/3 models: 0 turns off "thinking" (faster, slightly less careful). Empty = Google default
  GEMINI_THINKING_BUDGET: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().default(60000),
  QUESTION_CACHE_HOURS: z.coerce.number().default(24), // how long generated question sets are reused
  // If Gemini is down or over its free limit, answer from the built-in offline AI instead of failing (mock | off)
  AI_FALLBACK: z.enum(['mock', 'off']).default('mock'),
  // Use an extra AI call to write the report summary (on | off). Off saves free-tier quota.
  BATCH_EVAL_SIZE: z.coerce.number().int().min(1).max(30).default(20), // answers evaluated per AI request (20 = a full interview in ONE request)
  AI_REPORT_SUMMARY: z.enum(['on', 'off']).default('off'),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().optional(), // this email becomes admin on registration
});

export const env = schema.parse(process.env);

if (env.NODE_ENV === 'production' && env.JWT_SECRET === 'dev-only-secret-change-me-please') {
  throw new Error('JWT_SECRET must be set to a strong value in production');
}