import 'server-only';
import { z } from 'zod';
import {
  ModelFinalTurnOutputSchema,
  ModelTurnOutputSchema,
  BattleTurnResponseSchema,
  type ApiErrorCode,
  type BattleTurnResponse,
  type ModelFinalTurnOutput,
  type ModelTurnOutput,
} from '@/lib/schemas/battle';
import type {
  EvaluationScores, InputMode, MisconceptionEntry, RoundNumber, TurnSource as TurnSourceType, ZorbEmotion,
} from '@/lib/schemas/evaluation';
import type { Mission, MissionRound } from '@/lib/schemas/mission';
import type { FinalReport, ReportNarrative } from '@/lib/schemas/report';
import { CONCEPT_ACCURACY_MIN } from '@/lib/game/constants';
import { aggregate, computeOverall, decideOutcome, understandingPercent } from '@/lib/game/scoring';
import { resolveEmotion } from '@/lib/game/emotions';
import { applyTurn } from '@/lib/game/misconception-tracker';
import { buildUserInput, buildZorbSystemPrompt } from '@/lib/prompts/zorb-system';
import { fallbackScores } from './fallback';
import { callGemini } from './gemini';
import { AiTimeout, getModelOutput, providerStatus, type ModelCall, type ModelResult } from './get-model-output';
import { mockModelOutput } from './mock';
import { signReceipt, type Receipt } from './receipt';

export class TurnError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly retryable: boolean,
    public readonly fallbackAllowed: boolean,
  ) {
    super(message);
    this.name = 'TurnError';
  }
}

export interface TrustedTurnContext {
  battleId: string;
  mission: Mission;
  round: MissionRound;
  studentAnswer: string;
  inputMode: InputMode;
  elapsedSeconds: number;
  history: ReadonlyArray<{ roundNumber: 1 | 2; answerSummary: string; zorbReplySummary: string; overall: number }>;
  previousEmotion: ZorbEmotion;
  previousScores: EvaluationScores[];
  previousMisconceptions: Readonly<Record<string, MisconceptionEntry>>;
  previousConcepts: string[];
  previousSources: TurnSourceType[];
  allowFallback: boolean;
  useMock: boolean;
  apiKey: string;
  model: string;
  signingSecret: string;
}

const stripEvidence = (entry: MisconceptionEntry) => {
  const { evidence: _evidence, ...rest } = entry;
  void _evidence;
  return rest;
};

function fallbackNarrative(mission: Mission, demonstrated: ReadonlySet<string>, remaining: Mission['misconceptions']): ReportNarrative {
  const areas: string[] = [];
  for (const c of mission.coreConcepts) {
    if (c.required && !demonstrated.has(c.id)) areas.push(`Explain: ${c.label}.`);
  }
  for (const m of remaining) areas.push(`Correct the idea: ${m.claim}`);
  return {
    strengths: ['You completed all three rounds.'],
    areasToImprove: areas.length > 0 ? areas.slice(0, 3) : ['Retry for a full AI review.'],
    improvedExplanation: mission.modelExplanation,
    learningSummary: 'Some of this battle used practice scoring, so treat the numbers as estimates.',
  };
}

function buildFinalReport(args: {
  mission: Mission;
  scores: EvaluationScores[];
  narrative: ReportNarrative | null;
  concepts: ReadonlySet<string>;
  misconceptions: Readonly<Record<string, MisconceptionEntry>>;
  provisional: boolean;
}): FinalReport {
  const { mission, scores, concepts, misconceptions, provisional } = args;
  const agg = aggregate(scores);
  const clearedIds = new Set(Object.values(misconceptions).filter((m) => m.status === 'cleared').map((m) => m.misconceptionId));
  const { outcome, reasons } = decideOutcome({
    finalScore: agg.overall,
    mission,
    clearedIds,
    demonstratedIds: concepts,
  });
  const cleared = mission.misconceptions
    .filter((m) => clearedIds.has(m.id))
    .map((m) => ({ id: m.id, claim: m.claim, correctUnderstanding: m.correctUnderstanding }));
  const remainingMyths = mission.misconceptions.filter((m) => {
    if (clearedIds.has(m.id)) return false;
    const status = misconceptions[m.id]?.status;
    return status === 'detected' || m.severity === 'critical';
  });
  const remaining = remainingMyths.map((m) => ({ id: m.id, claim: m.claim, correctUnderstanding: m.correctUnderstanding }));
  const narrative = args.narrative ?? fallbackNarrative(mission, concepts, remainingMyths);
  return {
    overallScore: agg.overall,
    accuracy: agg.accuracy,
    clarity: agg.clarity,
    examples: agg.examples,
    followUpHandling: agg.followUpHandling,
    ...narrative,
    misconceptionsCleared: cleared,
    misconceptionsRemaining: remaining,
    outcome,
    outcomeReasons: reasons,
    provisional,
  };
}

function mapProviderError(error: unknown): TurnError {
  if (error instanceof AiTimeout) {
    return new TurnError(504, 'AI_TIMEOUT', 'ZORB took too long to think. Your answer is saved. Try again.', true, true);
  }
  const status = providerStatus(error);
  if (status === 429) {
    return new TurnError(429, 'RATE_LIMITED', 'Too many alien signals. Wait a moment.', true, true);
  }
  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return new TurnError(503, 'AI_NOT_CONFIGURED', 'The AI is not set up on this server.', false, true);
  }
  if (status !== undefined && status >= 500) {
    return new TurnError(503, 'AI_UNAVAILABLE', "ZORB's translator is offline. Your answer is saved.", true, true);
  }
  return new TurnError(500, 'INTERNAL', 'Something broke on our side. Your answer is saved.', true, false);
}

export interface EvaluateTurnResult {
  response: BattleTurnResponse;
  meta: { source: TurnSourceType; repaired: boolean; model: string };
}

export async function evaluateTurn(ctx: TrustedTurnContext): Promise<EvaluateTurnResult> {
  const { mission, round, studentAnswer, useMock } = ctx;
  const schema = round.roundNumber === 3 ? ModelFinalTurnOutputSchema : ModelTurnOutputSchema;
  const system = buildZorbSystemPrompt(mission, round);
  const initialInput = buildUserInput({
    studentAnswer,
    inputMode: ctx.inputMode,
    currentEmotion: ctx.previousEmotion,
    history: ctx.history,
  });
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  delete jsonSchema.$schema;

  const call: ModelCall = useMock
    ? async () => JSON.stringify(mockModelOutput(mission, round, studentAnswer))
    : (input, timeoutMs) =>
        callGemini({ apiKey: ctx.apiKey, model: ctx.model, system, input, schema: jsonSchema, timeoutMs });

  const result: ModelResult<ModelTurnOutput | ModelFinalTurnOutput> = await getModelOutput(schema, initialInput, call);

  let modelOut: ModelTurnOutput | ModelFinalTurnOutput;
  let source: TurnSourceType;
  let repaired = false;
  const fallbackOut = (): ModelTurnOutput => {
    const fb = fallbackScores(studentAnswer, mission, round);
    const { overall: _overall, ...dims } = fb;
    void _overall;
    return {
      zorbReply: 'My translator is glitching! Here is a practice score, human.',
      suggestedEmotion: 'confused',
      scores: dims,
      conceptsDemonstrated: [],
      misconceptionUpdates: [],
      coachTip: 'Practice scoring only checks key ideas. Retry for a full AI review.',
    };
  };

  if (result.ok) {
    modelOut = result.value;
    source = useMock ? 'mock' : 'gemini';
    repaired = result.repaired;
  } else if (result.kind === 'invalid_output') {
    modelOut = fallbackOut();
    source = 'fallback';
  } else if (ctx.allowFallback) {
    modelOut = fallbackOut();
    source = 'fallback';
  } else {
    throw mapProviderError(result.error);
  }

  // 7. overall is computed by code, never by the model.
  const evaluation: EvaluationScores = { ...modelOut.scores, overall: computeOverall(modelOut.scores) };

  // 8. Known concept ids only, gated on accuracy.
  const knownConceptIds = new Set(mission.coreConcepts.map((c) => c.id));
  const newConcepts = evaluation.accuracy >= CONCEPT_ACCURACY_MIN
    ? Array.from(new Set(modelOut.conceptsDemonstrated.filter((id) => knownConceptIds.has(id))))
    : [];
  const allConcepts = Array.from(new Set([...ctx.previousConcepts, ...newConcepts]));

  // 9. Misconception rules are enforced by the engine.
  const updates = applyTurn({
    previous: ctx.previousMisconceptions,
    mission,
    round,
    reported: modelOut.misconceptionUpdates,
    accuracy: evaluation.accuracy,
    answer: studentAnswer,
  });
  const mergedMisconceptions: Record<string, MisconceptionEntry> = { ...ctx.previousMisconceptions };
  for (const u of updates) mergedMisconceptions[u.misconceptionId] = u;

  // 10. Emotion transitions are enforced by the engine.
  let emotion = resolveEmotion(ctx.previousEmotion, modelOut.suggestedEmotion, evaluation.overall);

  // 11. Understanding is the mean of all completed rounds so far.
  const allScores = [...ctx.previousScores, evaluation];
  const understanding = understandingPercent(allScores);

  // 12. Final report on round 3.
  let finalReport: FinalReport | null = null;
  if (round.roundNumber === 3) {
    const finalSource = source;
    const provisional = [...ctx.previousSources, finalSource].some((s) => s === 'fallback');
    const narrative =
      finalSource === 'fallback' || !('report' in modelOut) ? null : modelOut.report;
    finalReport = buildFinalReport({
      mission,
      scores: allScores,
      narrative,
      concepts: new Set(allConcepts),
      misconceptions: mergedMisconceptions,
      provisional,
    });
    if (finalReport.outcome === 'victory') emotion = 'defeated';
  }

  const nextRound = round.roundNumber < 3 ? mission.rounds[round.roundNumber] : null;
  const roundNumber = round.roundNumber as RoundNumber;
  const receipt: Receipt = {
    v: 1,
    battleId: ctx.battleId,
    missionId: mission.id,
    roundNumber,
    scores: evaluation,
    emotion,
    concepts: allConcepts,
    misconceptions: Object.values(mergedMisconceptions).map(stripEvidence),
    source,
  };

  const response = BattleTurnResponseSchema.parse({
    battleId: ctx.battleId,
    roundNumber,
    zorbReply: modelOut.zorbReply,
    emotion,
    evaluation,
    conceptsDemonstrated: newConcepts,
    misconceptionUpdates: updates,
    understandingPercent: understanding,
    coachTip: modelOut.coachTip,
    nextRoundAvailable: round.roundNumber < 3,
    nextRoundPreview: nextRound
      ? {
          roundNumber: nextRound.roundNumber,
          challengeId: nextRound.id,
          title: nextRound.title,
          challengePrompt: nextRound.challengePrompt,
          timeLimitSeconds: nextRound.timeLimitSeconds,
        }
      : null,
    finalReport,
    source,
    receipt: signReceipt(receipt, ctx.signingSecret),
  });

  return { response, meta: { source, repaired, model: useMock ? 'mock' : ctx.model } };
}
