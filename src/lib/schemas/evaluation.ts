import { z } from 'zod';

export const BattleStatusSchema = z.enum(['idle', 'active', 'processing', 'completed', 'abandoned', 'error']);
export const BattleOutcomeSchema = z.enum(['victory', 'defeat']);
export const ZorbEmotionSchema = z.enum(['confused', 'skeptical', 'surprised', 'mind_blown', 'defeated']);
/** The model is never offered `defeated`. */
export const SuggestedEmotionSchema = z.enum(['confused', 'skeptical', 'surprised', 'mind_blown']);
export const MisconceptionStatusSchema = z.enum(['unseen', 'detected', 'cleared']);
export const InputModeSchema = z.enum(['voice', 'text']);
export const DifficultySchema = z.enum(['beginner', 'intermediate', 'advanced']);
export const SeveritySchema = z.enum(['minor', 'major', 'critical']);
export const TurnSourceSchema = z.enum(['gemini', 'fallback', 'mock']);

export const SlugSchema = z.string().max(40).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
export const ScoreSchema = z.number().int().min(0).max(100);
export const RoundNumberSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const DimensionScoresSchema = z.strictObject({
  accuracy: ScoreSchema,
  clarity: ScoreSchema,
  examples: ScoreSchema,
  followUpHandling: ScoreSchema,
});
export const EvaluationScoresSchema = z.strictObject({
  ...DimensionScoresSchema.shape,
  overall: ScoreSchema,
});

export const MisconceptionEntrySchema = z.strictObject({
  misconceptionId: SlugSchema,
  status: MisconceptionStatusSchema,
  evidence: z.string().max(220),
  roundDetected: RoundNumberSchema.nullable(),
  roundCleared: RoundNumberSchema.nullable(),
});

export type BattleStatus = z.infer<typeof BattleStatusSchema>;
export type BattleOutcome = z.infer<typeof BattleOutcomeSchema>;
export type ZorbEmotion = z.infer<typeof ZorbEmotionSchema>;
export type InputMode = z.infer<typeof InputModeSchema>;
export type TurnSource = z.infer<typeof TurnSourceSchema>;
export type RoundNumber = z.infer<typeof RoundNumberSchema>;
export type DimensionScores = z.infer<typeof DimensionScoresSchema>;
export type EvaluationScores = z.infer<typeof EvaluationScoresSchema>;
export type MisconceptionEntry = z.infer<typeof MisconceptionEntrySchema>;
export type MisconceptionStatus = z.infer<typeof MisconceptionStatusSchema>;
export type Difficulty = z.infer<typeof DifficultySchema>;
export type Severity = z.infer<typeof SeveritySchema>;
