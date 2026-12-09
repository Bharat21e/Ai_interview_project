import { env } from '../../config/env';
import { generateWithSource } from './aiProvider';
import { questionsSchema, type GeneratedQuestion } from './aiSchemas';
import { InterviewConfig, questionPrompt } from './promptBuilder';

/** ONE AI request creates every question of the interview. `source` says who answered (provider name or 'fallback'). */
export async function generateQuestionsWithSource(cfg: InterviewConfig): Promise<{ questions: GeneratedQuestion[]; source: string }> {
  const { system, prompt } = questionPrompt(cfg);
  // ONE request for all questions, then WAIT for the answer (AI_QUESTIONS_WAIT_MS, default 60 s). No repeated requests.
  // If it does not answer in time (or fails) we do NOT silently switch to the offline AI: an error is returned and the
  // app sends the user back to "New interview" with a "please try again" message.
  const out = await generateWithSource(
    { task: 'questions', system, prompt, context: cfg, timeoutMs: env.AI_QUESTIONS_WAIT_MS, noFallback: true },
    questionsSchema,
  );
  return {
    questions: out.data.questions.slice(0, cfg.count).map((q) => ({ ...q, difficulty: (cfg.difficulty as any) ?? q.difficulty })),
    source: out.source,
  };
}

export async function generateQuestions(cfg: InterviewConfig): Promise<GeneratedQuestion[]> {
  return (await generateQuestionsWithSource(cfg)).questions;
}