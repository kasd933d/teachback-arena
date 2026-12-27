import type { BattleOutcome, DimensionScores, EvaluationScores } from '@/lib/schemas/evaluation';
import type { Mission } from '@/lib/schemas/mission';
import type { OutcomeReason } from '@/lib/schemas/report';
import { SCORE_WEIGHTS as W, VICTORY_THRESHOLD } from './constants';

export function computeOverall(s: DimensionScores): number {
  return Math.round(
    (W.accuracy * s.accuracy + W.clarity * s.clarity + W.examples * s.examples
      + W.followUpHandling * s.followUpHandling) / 100,
  );
}

/** Mean of each dimension (rounded), then the weighted overall. Used for BOTH the meter and the report. */
export function aggregate(rounds: readonly DimensionScores[]): EvaluationScores {
  const mean = (k: keyof DimensionScores) =>
    rounds.length === 0 ? 0 : Math.round(rounds.reduce((t, r) => t + r[k], 0) / rounds.length);
  const dims: DimensionScores = {
    accuracy: mean('accuracy'),
    clarity: mean('clarity'),
    examples: mean('examples'),
    followUpHandling: mean('followUpHandling'),
  };
  return { ...dims, overall: computeOverall(dims) };
}

export const understandingPercent = (rounds: readonly DimensionScores[]) => aggregate(rounds).overall;
export const completionPercent = (completed: 0 | 1 | 2 | 3) => [0, 33, 67, 100][completed];

export function decideOutcome(args: {
  finalScore: number;
  mission: Mission;
  clearedIds: ReadonlySet<string>;
  demonstratedIds: ReadonlySet<string>;
}): { outcome: BattleOutcome; reasons: OutcomeReason[] } {
  const reasons: OutcomeReason[] = [];
  if (args.finalScore < VICTORY_THRESHOLD) reasons.push('score_below_threshold');
  if (args.mission.misconceptions.some((m) => m.severity === 'critical' && !args.clearedIds.has(m.id)))
    reasons.push('critical_misconception_unresolved');
  if (args.mission.coreConcepts.some((c) => c.required && !args.demonstratedIds.has(c.id)))
    reasons.push('required_concept_missing');
  return { outcome: reasons.length === 0 ? 'victory' : 'defeat', reasons };
}
