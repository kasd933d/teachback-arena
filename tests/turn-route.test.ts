import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/ai/gemini', () => ({ callGemini: vi.fn() }));

import { callGemini } from '@/lib/ai/gemini';
import { POST } from '@/app/api/battle/turn/route';
import { AiTimeout } from '@/lib/ai/get-model-output';
import { resetRateLimit } from '@/lib/game/rate-limit';
import { MAX_ANSWER_CHARS, RATE_LIMIT_MAX_REQUESTS } from '@/lib/game/constants';

const mockedCall = vi.mocked(callGemini);

const BATTLE_ID = '8e28bbfb-1868-4a6b-bfb9-6623cc92f478';
const ORIGIN = 'http://localhost:3000';

const modelReply = JSON.stringify({
  zorbReply: 'Oh, a contract for software! That makes sense, human.',
  suggestedEmotion: 'surprised',
  scores: { accuracy: 90, clarity: 85, examples: 80, followUpHandling: 75 },
  conceptsDemonstrated: ['api-contract'],
  misconceptionUpdates: [],
  coachTip: 'Add one concrete example so a beginner can picture it.',
});

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    battleId: BATTLE_ID,
    missionId: 'api-master',
    roundNumber: 1,
    challengeId: 'api-r1',
    studentAnswer: 'An API is an agreed set of rules that lets one program request data from another, like a waiter taking an order.',
    inputMode: 'text',
    elapsedSeconds: 30,
    conversationHistory: [],
    allowFallback: false,
    ...overrides,
  };
}

function makeRequest(body: unknown, opts: { ip?: string; raw?: string; contentType?: string; omitOrigin?: boolean } = {}) {
  const headers = new Headers({
    'content-type': opts.contentType ?? 'application/json',
    'x-forwarded-for': opts.ip ?? '10.0.0.1',
  });
  if (!opts.omitOrigin) headers.set('origin', ORIGIN);
  return new Request('http://localhost:3000/api/battle/turn', {
    method: 'POST',
    headers,
    body: opts.raw ?? JSON.stringify(body),
  });
}

describe('POST /api/battle/turn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit();
    process.env.BATTLE_SIGNING_SECRET = 'test-signing-secret';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.AI_MOCK = 'false';
    delete process.env.VERCEL_ENV;
    mockedCall.mockResolvedValue(modelReply);
  });

  afterEach(() => {
    delete process.env.BATTLE_SIGNING_SECRET;
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_MOCK;
    vi.useRealTimers();
  });

  it('grades a valid answer with the mocked Gemini reply', async () => {
    const res = await POST(makeRequest(validBody()));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.source).toBe('gemini');
    expect(json.evaluation).toEqual({
      accuracy: 90, clarity: 85, examples: 80, followUpHandling: 75, overall: 85,
    });
    expect(json.emotion).toBe('surprised');
    expect(json.conceptsDemonstrated).toEqual(['api-contract']);
    expect(json.nextRoundAvailable).toBe(true);
    expect(json.nextRoundPreview).toMatchObject({ roundNumber: 2, challengeId: 'api-r2' });
    expect(json.finalReport).toBeNull();
    expect(typeof json.receipt).toBe('string');
    expect(mockedCall).toHaveBeenCalledTimes(1);
  });

  it('returns 504 AI_TIMEOUT when Gemini times out and fallback is off', async () => {
    mockedCall.mockRejectedValue(new AiTimeout());
    const res = await POST(makeRequest(validBody()));

    expect(res.status).toBe(504);
    const json = await res.json();
    expect(json.error.code).toBe('AI_TIMEOUT');
    expect(json.error.fallbackAllowed).toBe(true);
  });

  it('returns a practice score with source fallback when Gemini times out and fallback is on', async () => {
    mockedCall.mockRejectedValue(new AiTimeout());
    const res = await POST(makeRequest(validBody({ allowFallback: true })));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.source).toBe('fallback');
    expect(json.evaluation.overall).toBeLessThan(70);
  });

  it('returns 503 AI_UNAVAILABLE when Gemini is down with a 5xx error', async () => {
    mockedCall.mockRejectedValue(Object.assign(new Error('Service unavailable'), { status: 503 }));
    const res = await POST(makeRequest(validBody()));

    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.error.code).toBe('AI_UNAVAILABLE');
  });

  it('returns 429 RATE_LIMITED when Gemini reports a 429', async () => {
    mockedCall.mockRejectedValue(Object.assign(new Error('Too many requests'), { status: 429 }));
    const res = await POST(makeRequest(validBody()));

    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error.code).toBe('RATE_LIMITED');
  });

  it('rejects a non-JSON content type with 400', async () => {
    const res = await POST(makeRequest(validBody(), { contentType: 'text/plain' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');
    expect(mockedCall).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await POST(makeRequest(null, { raw: '{"battleId":' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');
  });

  it('rejects an answer over the max length before calling Gemini', async () => {
    const longAnswer = Array.from({ length: 300 }, (_, i) => `word${i}`).join(' ');
    expect(longAnswer.length).toBeGreaterThan(MAX_ANSWER_CHARS);
    const res = await POST(makeRequest(validBody({ studentAnswer: longAnswer })));

    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('ANSWER_INVALID');
    expect(mockedCall).not.toHaveBeenCalled();
  });

  it('rejects an oversized body with 413', async () => {
    const huge = 'x'.repeat(20 * 1024);
    const res = await POST(makeRequest(validBody(), { raw: JSON.stringify({ studentAnswer: huge }) }));
    expect(res.status).toBe(413);
    expect((await res.json()).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rejects a low-effort answer without calling Gemini', async () => {
    const res = await POST(makeRequest(validBody({ studentAnswer: 'ok' })));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('LOW_EFFORT');
    expect(mockedCall).not.toHaveBeenCalled();
  });

  it('rejects an unknown mission with 404', async () => {
    const res = await POST(makeRequest(validBody({ missionId: 'no-such-mission' })));
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('MISSION_NOT_FOUND');
  });

  it('rejects a mismatched challenge id with 422', async () => {
    const res = await POST(makeRequest(validBody({ challengeId: 'wrong-round' })));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('CHALLENGE_MISMATCH');
  });

  it('rejects a wrong origin with 400', async () => {
    const req = makeRequest(validBody(), { omitOrigin: true });
    req.headers.set('origin', 'https://evil.example');
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rate limits a client IP after the allowed number of requests', async () => {
    const ip = '10.9.9.9';
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = await POST(makeRequest(validBody(), { ip }));
      expect(res.status).toBe(200);
    }
    const blocked = await POST(makeRequest(validBody(), { ip }));
    expect(blocked.status).toBe(429);
    const json = await blocked.json();
    expect(json.error.code).toBe('RATE_LIMITED');
    expect(blocked.headers.get('retry-after')).toBeTruthy();

    // Another IP is not blocked.
    const other = await POST(makeRequest(validBody(), { ip: '10.9.9.10' }));
    expect(other.status).toBe(200);
  });
});
