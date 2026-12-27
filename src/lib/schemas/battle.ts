import { z } from 'zod';
import { MAX_ANSWER_CHARS } from '@/lib/game/constants';
import {
  DimensionScoresSchema, EvaluationScoresSchema, InputModeSchema, MisconceptionEntrySchema,
  RoundNumberSchema, ScoreSchema, SlugSchema, SuggestedEmotionSchema, TurnSourceSchema, ZorbEmotionSchema,
} from './evaluation';
import { FinalReportSchema, ReportNarrativeSchema } from './report';

export const HistoryItemSchema = z.strictObject({
  roundNumber: z.union([z.literal(1), z.literal(2)]),
  answerSummary: z.string().max(200),
  zorbReplySummary: z.string().max(280),
  scores: EvaluationScoresSchema,
  receipt: z.string().min(1).max(3000), // server-signed; the only trusted source of past numbers
});

export const BattleTurnRequestSchema = z
  .strictObject({
    battleId: z.uuid(),
    missionId: SlugSchema,
    roundNumber: RoundNumberSchema,
    challengeId: SlugSchema,
    studentAnswer: z.string().trim().min(1).max(MAX_ANSWER_CHARS),
    inputMode: InputModeSchema,
    elapsedSeconds: z.number().min(0).max(3600),
    conversationHistory: z.array(HistoryItemSchema).max(2),
    allowFallback: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const ok = v.conversationHistory.length === v.roundNumber - 1
      && v.conversationHistory.every((h, i) => h.roundNumber === i + 1);
    if (!ok) ctx.addIssue({ code: 'custom', path: ['conversationHistory'], message: 'history must hold exactly the earlier rounds, in order' });
  });

/** What Gemini returns on rounds 1 and 2. Untrusted until parsed. */
export const ModelTurnOutputSchema = z.strictObject({
  zorbReply: z.string().min(1).max(280),
  suggestedEmotion: SuggestedEmotionSchema,
  scores: DimensionScoresSchema,
  conceptsDemonstrated: z.array(z.string().max(40)).max(6),
  misconceptionUpdates: z.array(z.strictObject({
    misconceptionId: z.string().max(40),
    status: z.enum(['detected', 'cleared']),
    evidence: z.string().max(220),
  })).max(4),
  coachTip: z.string().min(1).max(260),
});
export const ModelFinalTurnOutputSchema = z.strictObject({
  ...ModelTurnOutputSchema.shape,
  report: ReportNarrativeSchema,
});

export const NextRoundPreviewSchema = z.strictObject({
  roundNumber: z.union([z.literal(2), z.literal(3)]),
  challengeId: SlugSchema,
  title: z.string(),
  challengePrompt: z.string(),
  timeLimitSeconds: z.number().int().positive(),
});

export const BattleTurnResponseSchema = z
  .strictObject({
    battleId: z.uuid(),
    roundNumber: RoundNumberSchema,
    zorbReply: z.string().min(1).max(280),
    emotion: ZorbEmotionSchema,
    evaluation: EvaluationScoresSchema,
    conceptsDemonstrated: z.array(SlugSchema),
    misconceptionUpdates: z.array(MisconceptionEntrySchema),
    understandingPercent: ScoreSchema,
    coachTip: z.string().max(260),
    nextRoundAvailable: z.boolean(),
    nextRoundPreview: NextRoundPreviewSchema.nullable(),
    finalReport: FinalReportSchema.nullable(),
    source: TurnSourceSchema,
    receipt: z.string().min(1).max(3000),
  })
  .superRefine((r, ctx) => {
    const last = r.roundNumber === 3;
    if (last !== (r.finalReport !== null)) ctx.addIssue({ code: 'custom', path: ['finalReport'], message: 'finalReport exists only on round 3' });
    if (r.nextRoundAvailable === last) ctx.addIssue({ code: 'custom', path: ['nextRoundAvailable'], message: 'wrong for this round' });
    if (r.nextRoundAvailable !== (r.nextRoundPreview !== null)) ctx.addIssue({ code: 'custom', path: ['nextRoundPreview'], message: 'must match nextRoundAvailable' });
  });

export const ApiErrorCodeSchema = z.enum([
  'BAD_REQUEST', 'MISSION_NOT_FOUND', 'PAYLOAD_TOO_LARGE', 'ANSWER_INVALID', 'LOW_EFFORT',
  'CHALLENGE_MISMATCH', 'HISTORY_INVALID', 'RATE_LIMITED', 'AI_UNAVAILABLE',
  'AI_NOT_CONFIGURED', 'AI_TIMEOUT', 'INTERNAL',
]);
export const ApiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: ApiErrorCodeSchema,
    message: z.string(),
    retryable: z.boolean(),
    fallbackAllowed: z.boolean(),
    requestId: z.string(),
  }),
});

export type HistoryItem = z.infer<typeof HistoryItemSchema>;
export type BattleTurnRequest = z.infer<typeof BattleTurnRequestSchema>;
export type ModelTurnOutput = z.infer<typeof ModelTurnOutputSchema>;
export type ModelFinalTurnOutput = z.infer<typeof ModelFinalTurnOutputSchema>;
export type NextRoundPreview = z.infer<typeof NextRoundPreviewSchema>;
export type BattleTurnResponse = z.infer<typeof BattleTurnResponseSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
