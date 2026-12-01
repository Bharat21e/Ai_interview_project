import { generateValidated } from './aiProvider';
import { questionsSchema, type GeneratedQuestion } from './aiSchemas';
import { InterviewConfig, questionPrompt } from './promptBuilder';

export async function generateQuestions(cfg: InterviewConfig): Promise<GeneratedQuestion[]> {
  const { system, prompt } = questionPrompt(cfg);
  const out = await generateValidated(
    { task: 'questions', system, prompt, context: cfg },
    questionsSchema,
  );
  return out.questions.slice(0, cfg.count).map((q) => ({ ...q, difficulty: (cfg.difficulty as any) ?? q.difficulty }));
}
