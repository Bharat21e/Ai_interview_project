import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { log } from '../../utils/logger';
import { withTimeout } from '../../utils/timeout';
import { recordUsage } from '../usageService';
import { GeminiProvider } from './geminiProvider';
import { MockProvider } from './mockProvider';

export type AITask = 'questions' | 'evaluation' | 'batchEvaluation' | 'followUp' | 'summary';

export interface AIRequest {
  task: AITask;
  system: string;
  prompt: string;
  /** Structured data used only by the offline mock provider. */
  context: any;
  /** How long to WAIT for the answer of this one request (ms). Default: AI_TIMEOUT_MS. */
  timeoutMs?: number;
  /** true = never switch to the offline AI; if the real AI does not answer, throw an error instead. */
  noFallback?: boolean;
}

/** Any AI vendor can be plugged in by implementing this one method. */
export interface AIProvider {
  name: string;
  generateJson(req: AIRequest): Promise<unknown>;
}

let provider: AIProvider | null = null;

export function getProvider(): AIProvider {
  if (provider) return provider;
  const choice = env.AI_PROVIDER ?? (env.GEMINI_API_KEY ? 'gemini' : 'mock');
  if (choice === 'gemini') {
    if (!env.GEMINI_API_KEY) throw new Error('AI_PROVIDER=gemini but GEMINI_API_KEY is missing');
    provider = new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL, env.AI_TIMEOUT_MS, env.GEMINI_THINKING_BUDGET?.trim() ? Number(env.GEMINI_THINKING_BUDGET) : undefined);
  } else {
    provider = new MockProvider();
  }
  log('info', 'AI provider selected', { provider: provider.name, fallback: env.AI_FALLBACK });
  return provider;
}

export function setProviderForTests(p: AIProvider | null) {
  provider = p;
}

function parseJsonLoose(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const cleaned = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned);
}

const short = (m: unknown) => String(m).replace(/\s+/g, ' ').slice(0, 220);

/** If the real AI is unavailable, answer from the built-in offline AI so the interview never gets stuck. */
async function offlineFallback<T>(req: AIRequest, schema: z.ZodType<T>): Promise<T | null> {
  if (req.noFallback || env.AI_FALLBACK !== 'mock' || getProvider().name === 'mock') return null;
  try {
    const parsed = schema.safeParse(parseJsonLoose(await new MockProvider().generateJson(req)));
    if (parsed.success) {
      log('warn', 'AI unavailable: used offline fallback', { task: req.task });
      recordUsage({ task: req.task, provider: 'mock-fallback', success: true, durationMs: 0 });
      return parsed.data;
    }
  } catch { /* fall through */ }
  return null;
}

export interface Generated<T> { data: T; source: string } // source = provider name, or 'fallback' when the offline AI answered

/**
 * ONE request to the AI, then WAIT for its answer (up to the time limit). No repeated requests.
 * The answer is parsed and checked with Zod; invalid output is NEVER stored or shown.
 * If the AI does not answer in time or fails: use the offline AI, or (noFallback) throw an error.
 */
export async function generateWithSource<T>(req: AIRequest, schema: z.ZodType<T>): Promise<Generated<T>> {
  const startedAt = Date.now();
  const waitMs = req.timeoutMs ?? env.AI_TIMEOUT_MS;
  let lastError: unknown;
  let timedOut = false;

  try {
    const raw = await withTimeout(getProvider().generateJson({ ...req, timeoutMs: waitMs }), waitMs, 'AI request');
    const parsed = schema.safeParse(parseJsonLoose(raw));
    if (parsed.success) {
      recordUsage({ task: req.task, provider: getProvider().name, success: true, durationMs: Date.now() - startedAt });
      log('info', 'AI call done', { task: req.task, ms: Date.now() - startedAt, provider: getProvider().name });
      return { data: parsed.data, source: getProvider().name };
    }
    lastError = parsed.error;
    log('warn', 'AI output failed validation', { task: req.task });
  } catch (err) {
    lastError = err;
    timedOut = /timed out/i.test(String((err as Error).message));
    log('warn', 'AI provider call failed', { task: req.task, ms: Date.now() - startedAt, message: short((err as Error).message) });
  }
  recordUsage({ task: req.task, provider: getProvider().name, success: false, durationMs: Date.now() - startedAt });

  const fallback = await offlineFallback(req, schema);
  if (fallback) { log('info', 'AI call done', { task: req.task, ms: Date.now() - startedAt, provider: 'offline-fallback' }); return { data: fallback, source: 'fallback' }; }

  log('error', 'AI generation gave up', { task: req.task, message: short((lastError as Error)?.message) });
  if (timedOut) throw new AppError(504, 'The AI is taking too long to answer. Please try again.');
  if (/"code"\s*:\s*429\b/.test(String((lastError as Error)?.message))) {
    throw new AppError(429, 'The AI usage limit has been reached for now. Please try again later.');
  }
  throw new AppError(502, 'The AI interviewer is unavailable right now. Please try again.');
}

export async function generateValidated<T>(req: AIRequest, schema: z.ZodType<T>): Promise<T> {
  return (await generateWithSource(req, schema)).data;
}