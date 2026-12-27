import type { ModelFinalTurnOutput, ModelTurnOutput } from '@/lib/schemas/battle';
import type { Mission, MissionRound } from '@/lib/schemas/mission';
import { fallbackScores } from './fallback';

const hitConcept = (text: string, keywords: string[]) => keywords.some((k) => text.includes(k.toLowerCase()));

/**
 * Canned, deterministic "model" output for AI_MOCK=true (local work and tests).
 * It still flows through every server gate: allow-lists, misconception rules, emotion rules.
 */
export function mockModelOutput(mission: Mission, round: MissionRound, answer: string): ModelTurnOutput | ModelFinalTurnOutput {
  const text = answer.toLowerCase();
  const base = fallbackScores(answer, mission, round);
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const targets = mission.coreConcepts.filter((c) => round.targetConceptIds.includes(c.id));
  const targetHits = targets.filter((c) => hitConcept(text, c.keywords)).length;
  const ratio = targets.length ? targetHits / targets.length : 1;
  const hasExample = /\b(for example|for instance|like|such as|imagine)\b/.test(text);
  const solid = words >= 8 && ratio >= 1;

  const accuracy = solid ? 88 : words >= 5 && ratio >= 0.5 ? 72 : base.accuracy;
  const clarity = words >= 8 ? 82 : base.clarity;
  const examples = round.expectsExample ? (hasExample ? 80 : 45) : 60;
  const followUpHandling = solid ? 80 : base.followUpHandling;

  const conceptsDemonstrated = accuracy >= 60
    ? mission.coreConcepts.filter((c) => hitConcept(text, c.keywords)).map((c) => c.id)
    : [];

  const misconceptionUpdates: ModelTurnOutput['misconceptionUpdates'] = [];
  if (round.targetMisconceptionId && accuracy >= 70) {
    misconceptionUpdates.push({
      misconceptionId: round.targetMisconceptionId,
      status: 'cleared',
      evidence: answer.trim().split(/\s+/).slice(0, 25).join(' ').slice(0, 220),
    });
  }

  const suggestedEmotion: ModelTurnOutput['suggestedEmotion'] =
    accuracy >= 85 && solid ? 'mind_blown' : accuracy >= 70 ? 'surprised' : 'skeptical';

  const zorbReply = solid
    ? round.roundNumber === 1
      ? 'OH! I think I am starting to understand! My antennae are glowing, human.'
      : round.roundNumber === 2
        ? 'WAIT! I have been thinking about this completely wrong!'
        : 'MY ALIEN BRAIN JUST EXPLODED!'
    : accuracy >= 70
      ? 'Hmm. That sounds suspiciously sensible. Tell me a little more, human.'
      : 'My brain is making question noises. Can you explain it another way, human?';

  const coachTip = solid
    ? 'Add one concrete example or a short analogy so a beginner can picture the idea.'
    : accuracy >= 70
      ? 'Name the key rules or steps directly, and give one everyday comparison.'
      : 'Start with one clear sentence that says what it is, then add a comparison or example.';

  const output: ModelTurnOutput = {
    zorbReply,
    suggestedEmotion,
    scores: { accuracy, clarity, examples, followUpHandling },
    conceptsDemonstrated,
    misconceptionUpdates,
    coachTip,
  };

  if (round.roundNumber === 3) {
    const final: ModelFinalTurnOutput = {
      ...output,
      report: {
        strengths: ['You explained the idea in your own words and connected it to the challenge.'],
        areasToImprove: ['Add one concrete example or analogy to make the idea easy to picture.'],
        improvedExplanation: mission.modelExplanation,
        learningSummary: 'You taught ZORB the core idea and corrected his misconception. Review the improved explanation to make it stick.',
      },
    };
    return final;
  }
  return output;
}
