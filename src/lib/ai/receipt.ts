import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  EvaluationScoresSchema, MisconceptionEntrySchema, RoundNumberSchema, SlugSchema,
  TurnSourceSchema, ZorbEmotionSchema,
} from '@/lib/schemas/evaluation';

export const ReceiptSchema = z.strictObject({
  v: z.literal(1),
  battleId: z.uuid(),
  missionId: SlugSchema,
  roundNumber: RoundNumberSchema,
  scores: EvaluationScoresSchema,
  emotion: ZorbEmotionSchema,
  concepts: z.array(SlugSchema),
  misconceptions: z.array(MisconceptionEntrySchema.omit({ evidence: true })),
  source: TurnSourceSchema,
});
export type Receipt = z.infer<typeof ReceiptSchema>;

const mac = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('base64url');

export function signReceipt(r: Receipt, secret: string): string {
  const body = Buffer.from(JSON.stringify(r)).toString('base64url');
  return `${body}.${mac(body, secret)}`;
}

export function verifyReceipt(token: string, secret: string): Receipt | null {
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(mac(body, secret));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return ReceiptSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
  } catch {
    return null;
  }
}
