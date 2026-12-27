import { computeOverall } from '@/lib/game/scoring';
import type { EvaluationScores } from '@/lib/schemas/evaluation';
import type { Mission, MissionRound } from '@/lib/schemas/mission';

/**
 * Offline keyword checker. Deliberately conservative: every dimension is <= 60, it never
 * demonstrates a concept and never clears a misconception, so it cannot grant unearned mastery.
 */
export function fallbackScores(answer: string, mission: Mission, round: MissionRound): EvaluationScores {
  const text = answer.toLowerCase();
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const targets = mission.coreConcepts.filter((c) => round.targetConceptIds.includes(c.id));
  const hit = targets.filter((c) => c.keywords.some((k) => text.includes(k.toLowerCase()))).length;
  const ratio = targets.length ? hit / targets.length : 0;
  const short = words < 4;
  const dims = {
    accuracy: short ? 20 : Math.min(60, 20 + Math.round(40 * ratio)),
    clarity: short ? 20 : words >= 8 && words <= 80 ? 60 : 40,
    examples: /\b(for example|for instance|like|such as|imagine)\b/.test(text) ? 60 : 30,
    followUpHandling: ratio > 0 ? 50 : 20,
  };
  return { ...dims, overall: computeOverall(dims) };
}
