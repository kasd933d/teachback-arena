import { z } from 'zod';
import { BattleOutcomeSchema, ScoreSchema, SlugSchema } from './evaluation';

const Count = z.number().int().min(0);

export const ProfileSchema = z.strictObject({
  version: z.literal(1),
  totalXp: Count,
  completedBattles: Count,
});

export const BattleSummarySchema = z.strictObject({
  battleId: z.uuid(),
  missionId: SlugSchema,
  overallScore: ScoreSchema,
  outcome: BattleOutcomeSchema,
  xp: Count,
  provisional: z.boolean(),
  completedAt: z.iso.datetime(),
});

export const ProgressSchema = z.strictObject({
  version: z.literal(1),
  bestScores: z.record(SlugSchema, ScoreSchema),
  recentBattles: z.array(BattleSummarySchema).max(10),
  recordedBattleIds: z.array(z.uuid()).max(50), // idempotency guard for XP
  metrics: z.strictObject({
    battlesStarted: Count, battlesCompleted: Count, roundsCompleted: Count, replays: Count,
    voiceAnswers: Count, textAnswers: Count, secondsInCompletedBattles: Count,
  }),
});

export const SettingsSchema = z.strictObject({ version: z.literal(1), muted: z.boolean() });

export type Profile = z.infer<typeof ProfileSchema>;
export type Progress = z.infer<typeof ProgressSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type BattleSummary = z.infer<typeof BattleSummarySchema>;
