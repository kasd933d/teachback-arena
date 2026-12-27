import { NextResponse } from 'next/server';
import { evaluateTurn, TurnError, type TrustedTurnContext } from '@/lib/ai/evaluate-turn';
import { verifyReceipt, type Receipt } from '@/lib/ai/receipt';
import { MAX_BODY_BYTES } from '@/lib/game/constants';
import { checkRateLimit } from '@/lib/game/rate-limit';
import { getMission } from '@/lib/missions/missions';
import { BattleTurnRequestSchema, type ApiErrorCode, type BattleTurnRequest } from '@/lib/schemas/battle';
import type { EvaluationScores, MisconceptionEntry, TurnSource, ZorbEmotion } from '@/lib/schemas/evaluation';

export const runtime = 'nodejs';
export const maxDuration = 40;

const DEV_FALLBACK_SECRET = 'teachback-arena-local-dev-secret';

export const isLowEffort = (s: string) => {
  const t = s.trim();
  return !/\p{L}/u.test(t) // no letters at all
    || /^(.)\1{4,}$/u.test(t.replace(/\s/g, '')) // one repeated character
    || (t.length < 8 && t.split(/\s+/).length < 2); // a single tiny word
};

function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryable: boolean,
  fallbackAllowed: boolean,
  requestId: string,
  headers?: Record<string, string>,
) {
  return NextResponse.json(
    { error: { code, message, retryable, fallbackAllowed, requestId } },
    { status, headers },
  );
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function sameScores(a: EvaluationScores, b: EvaluationScores) {
  return (
    a.accuracy === b.accuracy && a.clarity === b.clarity && a.examples === b.examples
    && a.followUpHandling === b.followUpHandling && a.overall === b.overall
  );
}

function logTurn(entry: {
  requestId: string;
  missionId: string | null;
  roundNumber: number | null;
  inputMode: string | null;
  status: number;
  errorCode: ApiErrorCode | null;
  source: TurnSource | null;
  repaired: boolean | null;
  latencyMs: number;
  model: string | null;
}) {
  console.log(JSON.stringify(entry));
}

export async function POST(request: Request) {
  const started = Date.now();
  const requestId = `req_${crypto.randomUUID().slice(0, 8)}`;
  const log = (fields: Partial<Parameters<typeof logTurn>[0]>) =>
    logTurn({
      requestId,
      missionId: null,
      roundNumber: null,
      inputMode: null,
      status: 0,
      errorCode: null,
      source: null,
      repaired: null,
      latencyMs: Date.now() - started,
      model: null,
      ...fields,
    });

  // 1. Content type and origin.
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    log({ status: 400, errorCode: 'BAD_REQUEST' });
    return errorResponse(400, 'BAD_REQUEST', 'Something went wrong with that request. Restart the battle.', false, false, requestId);
  }
  const origin = request.headers.get('origin');
  if (origin) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    const host = (forwardedHost ? forwardedHost.split(',')[0].trim() : null)
      ?? request.headers.get('host')
      ?? new URL(request.url).host;
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (originHost !== host) {
      log({ status: 400, errorCode: 'BAD_REQUEST' });
      return errorResponse(400, 'BAD_REQUEST', 'Something went wrong with that request. Restart the battle.', false, false, requestId);
    }
  }

  // 1b. Rate limit per client IP, before any body or AI work.
  const limit = checkRateLimit(clientIp(request));
  if (!limit.allowed) {
    log({ status: 429, errorCode: 'RATE_LIMITED' });
    return errorResponse(429, 'RATE_LIMITED', 'Too many alien signals. Wait a moment.', true, false, requestId, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  // 2. Body size.
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    log({ status: 400, errorCode: 'BAD_REQUEST' });
    return errorResponse(400, 'BAD_REQUEST', 'Something went wrong with that request. Restart the battle.', false, false, requestId);
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    log({ status: 413, errorCode: 'PAYLOAD_TOO_LARGE' });
    return errorResponse(413, 'PAYLOAD_TOO_LARGE', 'That answer is too long.', false, false, requestId);
  }

  // 3. JSON and schema.
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    log({ status: 400, errorCode: 'BAD_REQUEST' });
    return errorResponse(400, 'BAD_REQUEST', 'Something went wrong with that request. Restart the battle.', false, false, requestId);
  }
  const parsed = BattleTurnRequestSchema.safeParse(json);
  if (!parsed.success) {
    const onlyAnswer = parsed.error.issues.length > 0
      && parsed.error.issues.every((issue) => issue.path[0] === 'studentAnswer');
    if (onlyAnswer) {
      log({ status: 422, errorCode: 'ANSWER_INVALID' });
      return errorResponse(422, 'ANSWER_INVALID', 'ZORB needs a few more words. What does it do?', true, false, requestId);
    }
    log({ status: 400, errorCode: 'BAD_REQUEST' });
    return errorResponse(400, 'BAD_REQUEST', 'Something went wrong with that request. Restart the battle.', false, false, requestId);
  }
  const body: BattleTurnRequest = parsed.data;
  const baseLog = { missionId: body.missionId, roundNumber: body.roundNumber, inputMode: body.inputMode };

  // 4. Mission and challenge.
  const mission = getMission(body.missionId);
  if (!mission) {
    log({ ...baseLog, status: 404, errorCode: 'MISSION_NOT_FOUND' });
    return errorResponse(404, 'MISSION_NOT_FOUND', 'That mission does not exist.', false, false, requestId);
  }
  const round = mission.rounds[body.roundNumber - 1];
  if (!round || round.id !== body.challengeId) {
    log({ ...baseLog, status: 422, errorCode: 'CHALLENGE_MISMATCH' });
    return errorResponse(422, 'CHALLENGE_MISMATCH', 'This battle is out of date. Start a new one.', false, false, requestId);
  }

  // 5. Receipts: the only trusted source of past scores and state.
  const isProduction = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
  const signingSecret = process.env.BATTLE_SIGNING_SECRET || (isProduction ? '' : DEV_FALLBACK_SECRET);
  if (!signingSecret) {
    log({ ...baseLog, status: 503, errorCode: 'AI_NOT_CONFIGURED' });
    return errorResponse(503, 'AI_NOT_CONFIGURED', 'The AI is not set up on this server.', false, true, requestId);
  }
  const receipts: Receipt[] = [];
  for (const item of body.conversationHistory) {
    const receipt = verifyReceipt(item.receipt, signingSecret);
    if (
      !receipt
      || receipt.battleId !== body.battleId
      || receipt.missionId !== body.missionId
      || receipt.roundNumber !== item.roundNumber
      || !sameScores(receipt.scores, item.scores)
    ) {
      log({ ...baseLog, status: 422, errorCode: 'HISTORY_INVALID' });
      return errorResponse(422, 'HISTORY_INVALID', 'This battle is out of date. Start a new one.', false, false, requestId);
    }
    receipts.push(receipt);
  }
  const previousEmotion: ZorbEmotion = receipts[receipts.length - 1]?.emotion ?? 'confused';
  const previousScores = receipts.map((r) => r.scores);
  const previousMisconceptions: Record<string, MisconceptionEntry> = {};
  for (const r of receipts) {
    for (const m of r.misconceptions) previousMisconceptions[m.misconceptionId] = { ...m, evidence: '' };
  }
  const previousConcepts = Array.from(new Set(receipts.flatMap((r) => r.concepts)));
  const previousSources: TurnSource[] = receipts.map((r) => r.source);

  // 6. Low effort: no AI call.
  if (isLowEffort(body.studentAnswer)) {
    log({ ...baseLog, status: 422, errorCode: 'LOW_EFFORT' });
    return errorResponse(422, 'LOW_EFFORT', 'ZORB needs a few more words. What does it do?', true, false, requestId);
  }

  // 7. Secrets.
  const useMock = process.env.AI_MOCK === 'true' && process.env.VERCEL_ENV !== 'production';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const apiKey = process.env.GEMINI_API_KEY ?? '';
  if (!useMock && !apiKey) {
    log({ ...baseLog, status: 503, errorCode: 'AI_NOT_CONFIGURED', model });
    return errorResponse(503, 'AI_NOT_CONFIGURED', 'The AI is not set up on this server.', false, true, requestId);
  }

  // 8. Grade.
  const trusted: TrustedTurnContext = {
    battleId: body.battleId,
    mission,
    round,
    studentAnswer: body.studentAnswer,
    inputMode: body.inputMode,
    elapsedSeconds: body.elapsedSeconds,
    history: body.conversationHistory.map((h, i) => ({
      roundNumber: h.roundNumber,
      answerSummary: h.answerSummary,
      zorbReplySummary: h.zorbReplySummary,
      overall: receipts[i].scores.overall,
    })),
    previousEmotion,
    previousScores,
    previousMisconceptions,
    previousConcepts,
    previousSources,
    allowFallback: body.allowFallback,
    useMock,
    apiKey,
    model,
    signingSecret,
  };

  try {
    const { response, meta } = await evaluateTurn(trusted);
    log({
      ...baseLog,
      status: 200,
      source: meta.source,
      repaired: meta.repaired,
      model: meta.model,
    });
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    if (error instanceof TurnError) {
      log({ ...baseLog, status: error.status, errorCode: error.code, model });
      return errorResponse(error.status, error.code, error.message, error.retryable, error.fallbackAllowed, requestId);
    }
    console.error(JSON.stringify({ requestId, error: 'unexpected_turn_failure' }));
    log({ ...baseLog, status: 500, errorCode: 'INTERNAL', model });
    return errorResponse(500, 'INTERNAL', 'Something broke on our side. Your answer is saved.', true, false, requestId);
  }
}
