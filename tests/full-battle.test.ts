import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/ai/gemini', () => ({ callGemini: vi.fn() }));

import { callGemini } from '@/lib/ai/gemini';
import { POST } from '@/app/api/battle/turn/route';
import { resetRateLimit } from '@/lib/game/rate-limit';
import { battleReducer, initialBattleState, battleXp, type BattleState, type PublicMission } from '@/lib/game/game-state';
import { toPublicMission, getMission } from '@/lib/missions/missions';
import { applyBattleToProfile, applyBattleToProgress, DEFAULT_PROGRESS, DEFAULT_PROFILE } from '@/lib/storage/local-storage';
import type { BattleTurnResponse } from '@/lib/schemas/battle';

const mockedCall = vi.mocked(callGemini);
const MISSION: PublicMission = toPublicMission(getMission('api-master')!);

const STRONG_REPLY = JSON.stringify({
  zorbReply: 'A contract for software! That makes sense, human.',
  suggestedEmotion: 'surprised',
  scores: { accuracy: 92, clarity: 88, examples: 85, followUpHandling: 85 },
  conceptsDemonstrated: ['api-contract'],
  misconceptionUpdates: [],
  coachTip: 'Add one concrete example to make it easy to picture.',
});

const STRONG_ROUND_2 = JSON.stringify({
  zorbReply: 'Oh! So the database sits behind the API. I was wrong!',
  suggestedEmotion: 'mind_blown',
  scores: { accuracy: 94, clarity: 90, examples: 86, followUpHandling: 90 },
  conceptsDemonstrated: ['api-contract'],
  misconceptionUpdates: [
    { misconceptionId: 'api-is-database', status: 'cleared', evidence: 'An API is not a database' },
  ],
  coachTip: 'Good correction. Name the request and response next.',
});

const STRONG_ROUND_3 = JSON.stringify({
  zorbReply: 'MY ALIEN BRAIN JUST EXPLODED!',
  suggestedEmotion: 'mind_blown',
  scores: { accuracy: 92, clarity: 90, examples: 88, followUpHandling: 90 },
  conceptsDemonstrated: ['api-contract', 'request-response'],
  misconceptionUpdates: [],
  coachTip: 'Clear walkthrough. Keep using the request and response words.',
  report: {
    strengths: ['You explained the idea in your own words.', 'You corrected the database misconception.'],
    areasToImprove: ['Add one concrete everyday example.'],
    improvedExplanation:
      'An API is an agreed set of rules that lets one program ask another for data or actions. The app sends a request to a service and gets a response back.',
    learningSummary: 'You taught ZORB how APIs work and corrected his main misconception.',
  },
});

const WEAK_REPLY = JSON.stringify({
  zorbReply: 'My brain is making question noises. Can you explain it another way?',
  suggestedEmotion: 'skeptical',
  scores: { accuracy: 30, clarity: 35, examples: 20, followUpHandling: 25 },
  conceptsDemonstrated: [],
  misconceptionUpdates: [],
  coachTip: 'Start with one clear sentence that says what an API is.',
});

const WEAK_ROUND_2 = JSON.stringify({
  zorbReply: 'So I was right? The database stores everything?',
  suggestedEmotion: 'skeptical',
  scores: { accuracy: 25, clarity: 30, examples: 20, followUpHandling: 20 },
  conceptsDemonstrated: [],
  misconceptionUpdates: [
    { misconceptionId: 'api-is-database', status: 'detected', evidence: 'yes it is a database' },
  ],
  coachTip: 'Say clearly that an API is not a database.',
});

const WEAK_ROUND_3 = JSON.stringify({
  zorbReply: 'I still do not understand how the app gets the forecast.',
  suggestedEmotion: 'skeptical',
  scores: { accuracy: 30, clarity: 30, examples: 20, followUpHandling: 25 },
  conceptsDemonstrated: [],
  misconceptionUpdates: [],
  coachTip: 'Describe the request and the response in order.',
  report: {
    strengths: ['You completed all three rounds.'],
    areasToImprove: ['Explain the rules of an API.', 'Describe the request and response.'],
    improvedExplanation:
      'An API is an agreed set of rules that lets one program ask another for data or actions. The app sends a request to a service and gets a response back.',
    learningSummary: 'Practice again and focus on naming the rules and the request and response.',
  },
});

function validBody(state: BattleState, answer: string) {
  const mission = state.mission!;
  const round = mission.rounds[state.roundNumber - 1];
  return {
    battleId: state.battleId!,
    missionId: mission.id,
    roundNumber: state.roundNumber,
    challengeId: round.id,
    studentAnswer: answer,
    inputMode: 'text',
    elapsedSeconds: 40,
    conversationHistory: state.rounds.slice(0, 2).map((r) => ({
      roundNumber: r.roundNumber,
      answerSummary: r.answer.slice(0, 200),
      zorbReplySummary: r.response.zorbReply.slice(0, 280),
      scores: r.response.evaluation,
      receipt: r.response.receipt,
    })),
    allowFallback: false,
  };
}

async function runBattle(modelReplies: string[], answers: string[], battleId: string) {
  let state = battleReducer(initialBattleState, { type: 'START', mission: MISSION, battleId });
  const responses: BattleTurnResponse[] = [];

  for (let i = 0; i < 3; i++) {
    const answer = answers[i];
    state = battleReducer(state, { type: 'SET_DRAFT', draft: answer });
    state = battleReducer(state, { type: 'SUBMIT' });
    const body = validBody(state, answer);
    mockedCall.mockResolvedValueOnce(modelReplies[i]);

    const res = await POST(
      new Request('http://localhost:3000/api/battle/turn', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': `10.1.0.${i + 1}`,
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify(body),
      }),
    );
    expect(res.status).toBe(200);
    const turn = (await res.json()) as BattleTurnResponse;
    responses.push(turn);

    state = battleReducer(state, {
      type: 'TURN_RECEIVED',
      response: turn,
      inputMode: 'text',
      answer,
      overtime: false,
      elapsedSeconds: 40,
    });
    if (i < 2) state = battleReducer(state, { type: 'NEXT_ROUND' });
  }
  return { state, responses };
}

const STRONG_ANSWERS = [
  'An API is a contract that lets one program request data from another, like a waiter taking an order.',
  'No, an API is not a database. The database may sit behind the API, but the API is the set of rules for asking for data.',
  'The weather app sends a request to the weather API for the forecast, and the API sends back a response with the data.',
];

const WEAK_ANSWERS = [
  'An API is a thing for computers maybe.',
  'Yes it is a database that stores everything.',
  'The app just gets the weather somehow.',
];

describe('full battle flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit();
    process.env.BATTLE_SIGNING_SECRET = 'test-signing-secret';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.AI_MOCK = 'false';
    delete process.env.VERCEL_ENV;
  });

  it('victory: three rounds end with a final report, victory outcome and ZORB defeated', async () => {
    const battleId = 'aaaaaaaa-1111-4111-8111-111111111111';
    const { state, responses } = await runBattle([STRONG_REPLY, STRONG_ROUND_2, STRONG_ROUND_3], STRONG_ANSWERS, battleId);

    expect(responses.every((r) => r.source === 'gemini')).toBe(true);
    expect(state.status).toBe('completed');
    expect(state.rounds).toHaveLength(3);
    expect(battleXp(state)).toBeGreaterThan(0);
    expect(state.combo.highestCombo).toBe(3);

    // Misconception cleared on round 2 and stays cleared.
    expect(responses[1].misconceptionUpdates[0]).toMatchObject({ misconceptionId: 'api-is-database', status: 'cleared' });
    expect(responses[2].understandingPercent).toBeGreaterThanOrEqual(70);

    const report = responses[2].finalReport!;
    expect(report).not.toBeNull();
    expect(report.outcome).toBe('victory');
    expect(report.outcomeReasons).toEqual([]);
    expect(report.misconceptionsCleared.map((m) => m.id)).toContain('api-is-database');
    expect(report.misconceptionsRemaining).toEqual([]);
    expect(report.provisional).toBe(false);
    expect(responses[2].emotion).toBe('defeated');
    expect(responses[2].nextRoundAvailable).toBe(false);
    expect(responses[2].nextRoundPreview).toBeNull();
  });

  it('defeat: weak answers end with defeat, reasons and unresolved misconception', async () => {
    const battleId = 'bbbbbbbb-2222-4222-8222-222222222222';
    const { state, responses } = await runBattle([WEAK_REPLY, WEAK_ROUND_2, WEAK_ROUND_3], WEAK_ANSWERS, battleId);

    expect(state.status).toBe('completed');
    const report = responses[2].finalReport!;
    expect(report.outcome).toBe('defeat');
    expect(report.outcomeReasons).toEqual([
      'score_below_threshold',
      'critical_misconception_unresolved',
      'required_concept_missing',
    ]);
    expect(report.misconceptionsRemaining.map((m) => m.id)).toContain('api-is-database');
    expect(report.misconceptionsCleared).toEqual([]);
    expect(report.overallScore).toBeLessThan(70);
    expect(responses[2].emotion).not.toBe('defeated');
  });

  it('replay: a second battle starts fresh and updates stored progress without double counting', async () => {
    const firstId = 'cccccccc-3333-4333-8333-333333333333';
    const first = await runBattle([STRONG_REPLY, STRONG_ROUND_2, STRONG_ROUND_3], STRONG_ANSWERS, firstId);
    const firstReport = first.responses[2].finalReport!;

    let progress = applyBattleToProgress(DEFAULT_PROGRESS, {
      battleId: firstId,
      missionId: 'api-master',
      overallScore: firstReport.overallScore,
      outcome: firstReport.outcome,
      xp: battleXp(first.state),
      provisional: false,
      completedAt: '2026-12-27T12:00:00.000Z',
    });
    let profile = applyBattleToProfile(DEFAULT_PROFILE, battleXp(first.state));
    const firstProgress = progress;

    // Replay: reset the finished battle and start a new one.
    const resetState = battleReducer(first.state, { type: 'RESET' });
    expect(resetState).toEqual(initialBattleState);

    const secondId = 'dddddddd-4444-4444-8444-444444444444';
    const second = await runBattle([STRONG_REPLY, STRONG_ROUND_2, STRONG_ROUND_3], STRONG_ANSWERS, secondId);
    expect(second.state.battleId).toBe(secondId);
    expect(second.state.roundNumber).toBe(3);
    expect(second.responses[2].finalReport!.outcome).toBe('victory');
    expect(second.responses[0].understandingPercent).toBeTypeOf('number');

    // Stored progress records the replay and keeps the best score.
    const secondReport = second.responses[2].finalReport!;
    progress = applyBattleToProgress(progress, {
      battleId: secondId,
      missionId: 'api-master',
      overallScore: secondReport.overallScore,
      outcome: secondReport.outcome,
      xp: battleXp(second.state),
      provisional: false,
      completedAt: '2026-12-27T12:05:00.000Z',
    });
    profile = applyBattleToProfile(profile, battleXp(second.state));

    expect(progress.metrics.battlesCompleted).toBe(2);
    expect(progress.bestScores['api-master']).toBe(Math.max(firstReport.overallScore, secondReport.overallScore));
    expect(progress.recentBattles).toHaveLength(2);
    expect(progress.recentBattles[0].battleId).toBe(secondId);
    expect(progress.recordedBattleIds).toEqual([firstId, secondId]);
    expect(profile.completedBattles).toBe(2);
    expect(profile.totalXp).toBe(battleXp(first.state) + battleXp(second.state));

    // Duplicate completion of the same battle id must not change progress.
    expect(
      applyBattleToProgress(progress, {
        battleId: secondId,
        missionId: 'api-master',
        overallScore: secondReport.overallScore,
        outcome: secondReport.outcome,
        xp: battleXp(second.state),
        provisional: false,
        completedAt: '2026-12-27T12:05:00.000Z',
      }),
    ).toBe(progress);
    expect(firstProgress.metrics.battlesCompleted).toBe(1);
  });
});
