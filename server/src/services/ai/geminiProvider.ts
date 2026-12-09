import { GoogleGenAI } from '@google/genai';
import { withTimeout } from '../../utils/timeout';
import type { AIProvider, AIRequest } from './aiProvider';

export class GeminiProvider implements AIProvider {
  name = 'gemini';
  private client: GoogleGenAI;

  constructor(apiKey: string, private model: string, private timeoutMs: number, private thinkingBudget?: number) {
    this.client = new GoogleGenAI({ apiKey }); // key stays on the server
  }

  async generateJson({ system, prompt, timeoutMs }: AIRequest): Promise<unknown> {
    const call = this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        temperature: 0.7,
        // Optional: GEMINI_THINKING_BUDGET=0 skips the model's "thinking" step, which makes replies much faster.
        ...(this.thinkingBudget !== undefined && !Number.isNaN(this.thinkingBudget) ? { thinkingConfig: { thinkingBudget: this.thinkingBudget } } : {}),
      },
    });
    const res = await withTimeout(call, timeoutMs ?? this.timeoutMs, 'Gemini request');
    return res.text ?? '';
  }
}