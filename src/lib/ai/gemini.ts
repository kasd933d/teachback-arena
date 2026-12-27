import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { AiTimeout } from './get-model-output';

export interface GeminiCall {
  apiKey: string; model: string; system: string; input: string; schema: object; timeoutMs: number;
}

export async function callGemini(c: GeminiCall): Promise<string> {
  // One attempt only: retries are owned by getModelOutput (one 5xx retry at most).
  const ai = new GoogleGenAI({ apiKey: c.apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), c.timeoutMs);
  try {
    const request = ai
      .interactions.create(
        {
          model: c.model,
          store: false,
          system_instruction: c.system,
          input: c.input,
          response_format: { type: 'text', mime_type: 'application/json', schema: c.schema },
          generation_config: { thinking_level: 'low', max_output_tokens: 3000 },
          automatic_continuation: false,
        },
        { timeout_ms: c.timeoutMs, fetchOptions: { signal: controller.signal } },
      )
      .then((interaction) => interaction);
    const interaction = await withTimeout(request, c.timeoutMs);
    return interaction.output_text ?? '';
  } finally {
    clearTimeout(timer);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let id: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    id = setTimeout(() => reject(new AiTimeout()), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(id));
}
