import { z } from 'zod';
import { BattleOutcomeSchema, ScoreSchema, SlugSchema } from './evaluation';

/** The narrative part the model writes on round 3. All numbers come from the server. */
export const ReportNarrativeSchema = z.strictObject({
  strengths: z.array(z.string().min(1).max(200)).min(1).max(3),
  areasToImprove: z.array(z.string().min(1).max(200)).min(1).max(3),
  improvedExplanation: z.string().min(40).max(900),
  learningSummary: z.string().min(1).max(320),
});

export const ReportMisconceptionSchema = z.strictObject({
  id: SlugSchema,
  claim: z.string(),
  correctUnderstanding: z.string(),
});

export const OutcomeReasonSchema = z.enum([
  'score_below_threshold',
  'critical_misconception_unresolved',
  'required_concept_missing',
]);

export const FinalReportSchema = z.strictObject({
  overallScore: ScoreSchema,
  accuracy: ScoreSchema,
  clarity: ScoreSchema,
  examples: ScoreSchema,
  followUpHandling: ScoreSchema,
  ...ReportNarrativeSchema.shape,
  misconceptionsCleared: z.array(ReportMisconceptionSchema),
  misconceptionsRemaining: z.array(ReportMisconceptionSchema),
  outcome: BattleOutcomeSchema,
  outcomeReasons: z.array(OutcomeReasonSchema),
  provisional: z.boolean(), // true if any round used the offline fallback
});

export type ReportNarrative = z.infer<typeof ReportNarrativeSchema>;
export type OutcomeReason = z.infer<typeof OutcomeReasonSchema>;
export type FinalReport = z.infer<typeof FinalReportSchema>;
