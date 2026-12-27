import { describe, expect, it } from 'vitest';
import { aggregate, completionPercent, computeOverall, decideOutcome, understandingPercent } from '@/lib/game/scoring';
import { VICTORY_THRESHOLD } from '@/lib/game/constants';
import { getMission } from '@/lib/missions/missions';
import { resolveEmotion } from '@/lib/game/emotions';

const dims = (accuracy: number, clarity: number, examples: number, followUpHandling: number) => ({
  accuracy,
  clarity,
  examples,
  followUpHandling,
});

describe('computeOverall', () => {
  it('applies the 40/25/20/15 weights and rounds', () => {
    // 100*40 + 50*25 + 0*20 + 100*15 = 6750 -> 67.5 -> 68
    expect(computeOverall(dims(100, 50, 0, 100))).toBe(68);
  });

  it('returns 0 for all zeros and 100 for all hundreds', () => {
    expect(computeOverall(dims(0, 0, 0, 0))).toBe(0);
    expect(computeOverall(dims(100, 100, 100, 100))).toBe(100);
  });
});

describe('aggregate and understandingPercent', () => {
  it('averages each dimension first, then computes the overall', () => {
    const result = aggregate([dims(100, 80, 60, 40), dims(80, 60, 40, 20)]);
    expect(result).toEqual({
      accuracy: 90,
      clarity: 70,
      examples: 50,
      followUpHandling: 30,
      overall: 68, // 90*0.4 + 70*0.25 + 50*0.2 + 30*0.15 = 68
    });
  });

  it('is 0 for an empty list', () => {
    expect(aggregate([])).toEqual({
      accuracy: 0, clarity: 0, examples: 0, followUpHandling: 0, overall: 0,
    });
  });

  it('maps completion to 0, 33, 67, 100', () => {
    expect([0, 1, 2, 3].map((n) => completionPercent(n as 0 | 1 | 2 | 3))).toEqual([0, 33, 67, 100]);
  });

  it('understandingPercent matches aggregate overall', () => {
    const rounds = [dims(90, 90, 80, 80), dims(70, 70, 60, 60)];
    expect(understandingPercent(rounds)).toBe(aggregate(rounds).overall);
  });
});

describe('decideOutcome', () => {
  const mission = getMission('api-master')!;

  it('is a victory when threshold, critical misconceptions and required concepts are met', () => {
    const result = decideOutcome({
      finalScore: VICTORY_THRESHOLD,
      mission,
      clearedIds: new Set(['api-is-database']),
      demonstratedIds: new Set(['api-contract', 'request-response']),
    });
    expect(result).toEqual({ outcome: 'victory', reasons: [] });
  });

  it('is a defeat with every unmet reason listed', () => {
    const result = decideOutcome({
      finalScore: VICTORY_THRESHOLD - 1,
      mission,
      clearedIds: new Set(),
      demonstratedIds: new Set(),
    });
    expect(result.outcome).toBe('defeat');
    expect(result.reasons).toEqual([
      'score_below_threshold',
      'critical_misconception_unresolved',
      'required_concept_missing',
    ]);
  });

  it('ignores optional concepts', () => {
    const result = decideOutcome({
      finalScore: 90,
      mission,
      clearedIds: new Set(['api-is-database']),
      demonstratedIds: new Set(['api-contract', 'request-response']),
    });
    expect(result.outcome).toBe('victory');
  });
});

describe('resolveEmotion', () => {
  it('never offers mind_blown to a weak answer', () => {
    expect(resolveEmotion('surprised', 'mind_blown', 40)).toBe('skeptical');
  });

  it('allows a legal strong transition', () => {
    expect(resolveEmotion('surprised', 'mind_blown', 90)).toBe('mind_blown');
  });
});
