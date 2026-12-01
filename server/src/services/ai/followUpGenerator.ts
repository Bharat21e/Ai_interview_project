import { generateValidated } from './aiProvider';
import { followUpSchema } from './aiSchemas';
import { followUpPrompt } from './promptBuilder';

export async function generateFollowUp(input: { role: string; topic: string; questionText: string; answerText: string }) {
  const { system, prompt } = followUpPrompt(input);
  return generateValidated({ task: 'followUp', system, prompt, context: input }, followUpSchema);
}
