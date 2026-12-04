import { generateValidated } from './aiProvider';
import { evaluationSchema, type EvaluationResult } from './aiSchemas';
import { evaluationPrompt } from './promptBuilder';

export interface EvaluationInput {
  role: string;
  difficulty: string;
  questionText: string;
  expectedConcepts: string[];
  answerText: string;
  questionType?: string;
}

/** overallScore is computed by US (0-100), never trusted from the model. */
export function computeOverall(scores: EvaluationResult['scores']): number {
  const values = Object.values(scores);
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10);
}

export async function evaluateAnswer(input: EvaluationInput): Promise<EvaluationResult & { overallScore: number }> {
  const { system, prompt } = evaluationPrompt(input);
  const result = await generateValidated({ task: 'evaluation', system, prompt, context: input }, evaluationSchema);
  return { ...result, overallScore: computeOverall(result.scores) };
}