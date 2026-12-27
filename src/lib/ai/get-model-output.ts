import type { z } from 'zod';

export const CALL_TIMEOUT_MS = 15_000;
export const TOTAL_BUDGET_MS = 27_000;
const MIN_SECOND_ATTEMPT_MS = 8_000;

export class AiTimeout extends Error {
  constructor() {
    super('AI call timed out');
    this.name = 'AiTimeout';
  }
}
export type ModelCall = (input: string, timeoutMs: number) => Promise<string>;
export type ModelResult<T> =
  | { ok: true; value: T; repaired: boolean }
  | { ok: false; kind: 'invalid_output' }
  | { ok: false; kind: 'provider'; error: unknown };

export function parseModelJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

export const providerStatus = (e: unknown): number | undefined => {
  const x = e as { status?: unknown; statusCode?: unknown } | null;
  const s = x?.status ?? x?.statusCode;
  return typeof s === 'number' ? s : undefined;
};

/** At most TWO model calls: the first, then either one repair or one 5xx retry. */
export async function getModelOutput<T>(
  schema: z.ZodType<T>, input: string, call: ModelCall, now: () => number = Date.now,
): Promise<ModelResult<T>> {
  const deadline = now() + TOTAL_BUDGET_MS;
  let prompt = input;
  let repairing = false;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const remaining = deadline - now();
    if (attempt === 2 && remaining < MIN_SECOND_ATTEMPT_MS) break;
    let text: string;
    try {
      text = await call(prompt, Math.min(CALL_TIMEOUT_MS, remaining));
    } catch (error) {
      const status = providerStatus(error);
      if (attempt === 1 && (status === 500 || status === 502 || status === 503)) continue;
      // A failed repair call is still an invalid-output case, so the fallback can apply.
      return repairing ? { ok: false, kind: 'invalid_output' } : { ok: false, kind: 'provider', error };
    }
    const parsed = schema.safeParse(parseModelJson(text));
    if (parsed.success) return { ok: true, value: parsed.data, repaired: repairing };
    repairing = true;
    const problems = parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    prompt = JSON.stringify({
      originalInput: JSON.parse(input),
      repair: 'Your previous reply did not match the schema. Grade the same answer again and return only valid JSON.',
      problems,
    });
  }
  return { ok: false, kind: 'invalid_output' };
}
