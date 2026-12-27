import type { MisconceptionEntry, RoundNumber } from '@/lib/schemas/evaluation';
import type { Mission, MissionRound } from '@/lib/schemas/mission';
import { CLEAR_ACCURACY_MIN } from './constants';

export interface ReportedMisconception { misconceptionId: string; status: 'detected' | 'cleared'; evidence: string }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Evidence shown to the learner is always their own words. */
function groundEvidence(evidence: string, answer: string): string {
  if (evidence && norm(answer).includes(norm(evidence))) return evidence.slice(0, 220);
  return answer.trim().split(/\s+/).slice(0, 25).join(' ').slice(0, 220);
}

/** Returns only the entries that changed this turn. `cleared` is permanent. */
export function applyTurn(args: {
  previous: Readonly<Record<string, MisconceptionEntry>>;
  mission: Mission;
  round: MissionRound;
  reported: readonly ReportedMisconception[];
  accuracy: number;
  answer: string;
}): MisconceptionEntry[] {
  const { previous, mission, round, reported, accuracy, answer } = args;
  const known = new Set(mission.misconceptions.map((m) => m.id));
  const proposals = new Map<string, ReportedMisconception>();
  for (const r of reported) if (known.has(r.misconceptionId)) proposals.set(r.misconceptionId, r);
  const target = round.targetMisconceptionId;
  if (target && !proposals.has(target)) proposals.set(target, { misconceptionId: target, status: 'detected', evidence: '' });

  const changed: MisconceptionEntry[] = [];
  for (const [id, p] of proposals) {
    const prev = previous[id];
    if (prev?.status === 'cleared') continue;
    const status = p.status === 'cleared' && accuracy >= CLEAR_ACCURACY_MIN ? 'cleared' : 'detected';
    if (prev?.status === status) continue;
    const n: RoundNumber = round.roundNumber;
    changed.push({
      misconceptionId: id,
      status,
      evidence: groundEvidence(p.evidence, answer),
      roundDetected: prev?.roundDetected ?? n,
      roundCleared: status === 'cleared' ? n : null,
    });
  }
  return changed;
}
