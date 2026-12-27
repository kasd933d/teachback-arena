import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { AiTimeout } from './get-model-output';

export interface GeminiCall {
  apiKey: string; model: string; system: string; input: string; schema: object; timeoutMs: number;
}

export async function callGemini(c: GeminiCall): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: c.apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), c.timeoutMs);
  try {
    const promise = ai.models.generateContent({
      model: c.model,
      contents: c.input,
      config: {
        systemInstruction: c.system,
        responseMimeType: 'application/json',
        responseSchema: c.schema,
        maxOutputTokens: 3000,
        abortSignal: controller.signal,
      },
    });
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new AiTimeout()), c.timeoutMs);
    });
    const response = await Promise.race([promise, timeout]);
    return response.text ?? '';
  } catch (error) {
    if (error instanceof AiTimeout) throw error;
    const msg = (error as { name?: string; message?: string })?.name ?? '';
    if (msg.toLowerCase().includes('abort') || msg.toLowerCase().includes('timeout')) throw new AiTimeout();
    throw error;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}