import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { log } from '../../utils/logger';
import { recordUsage } from '../usageService';
import { GeminiProvider } from './geminiProvider';
import { MockProvider } from './mockProvider';

export type AITask = 'questions' | 'evaluation' | 'followUp' | 'summary';

export interface AIRequest {
  task: AITask;
  system: string;
  prompt: string;
  /** Structured data used only by the offline mock provider. */
  context: any;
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
    provider = new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL, env.AI_TIMEOUT_MS);
  } else {
    provider = new MockProvider();
  }
  log('info', 'AI provider selected', { provider: provider.name });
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

/**
 * Call the provider, parse JSON, validate with Zod. Bounded retries with short backoff.
 * Invalid output is NEVER stored or shown.
 */
export async function generateValidated<T>(
  req: AIRequest,
  schema: z.ZodType<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastError: unknown;
  const startedAt = Date.now();
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const data = parseJsonLoose(await getProvider().generateJson(req));
      const parsed = schema.safeParse(data);
      if (parsed.success) {
        recordUsage({ task: req.task, provider: getProvider().name, success: true, durationMs: Date.now() - startedAt });
        return parsed.data;
      }
      lastError = parsed.error;
      log('warn', 'AI output failed validation', { task: req.task, attempt });
    } catch (err) {
      lastError = err;
      log('warn', 'AI provider call failed', { task: req.task, attempt, message: (err as Error).message });
    }
    if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 400 * attempt));
  }
  recordUsage({ task: req.task, provider: getProvider().name, success: false, durationMs: Date.now() - startedAt });
  log('error', 'AI generation gave up', { task: req.task, message: (lastError as Error)?.message });
  throw new AppError(502, 'The AI interviewer is unavailable right now. Please try again.');
}
