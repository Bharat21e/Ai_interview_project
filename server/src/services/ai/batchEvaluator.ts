import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { generateValidated } from './aiProvider';
import { batchEvaluationSchema, type EvaluationResult } from './aiSchemas';
import { computeOverall } from './answerEvaluator';
import { batchEvaluationPrompt } from './promptBuilder';

export interface BatchItem { id: string; questionText: string; questionType?: string; expectedConcepts: string[]; answerText: string }
export type Evaluated = EvaluationResult & { overallScore: number };

const CHUNK = env.BATCH_EVAL_SIZE; // answers per AI call (default 20: a full interview is ONE call)
const ROUNDS = 2; // if the AI skipped some items, ask once more for just the missing ones

/** Evaluate many answers with as few AI calls as possible. Returns a map from item id to its evaluation. */
export async function evaluateBatch(meta: { role: string; difficulty: string }, items: BatchItem[]): Promise<Map<string, Evaluated>> {
  const done = new Map<string, Evaluated>();
  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    for (let round = 0; round < ROUNDS; round++) {
      const pending = chunk.filter((it) => !done.has(it.id));
      if (!pending.length) break;
      const { system, prompt } = batchEvaluationPrompt({ ...meta, items: pending });
      const out = await generateValidated(
        { task: 'batchEvaluation', system, prompt, context: { items: pending }, timeoutMs: Math.max(env.AI_TIMEOUT_MS, 60000) },
        batchEvaluationSchema,
      );
      const wanted = new Set(pending.map((p) => p.id));
      for (const ev of out.evaluations) {
        const id = String(ev.id);
        if (!wanted.has(id) || done.has(id)) continue; // ignore unknown or repeated ids
        const { id: _ignored, ...rest } = ev;
        done.set(id, { ...rest, overallScore: computeOverall(rest.scores) });
      }
    }
    if (chunk.some((it) => !done.has(it.id))) {
      throw new AppError(502, 'The AI could not evaluate every answer. Please press Finish again.');
    }
  }
  return done;
}