'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  battleReducer,
  initialBattleState,
  type BattleAction,
  type BattleState,
  type ClientError,
  type PublicMission,
} from '@/lib/game/game-state';
import { ApiErrorSchema, BattleTurnResponseSchema, type BattleTurnRequest, type HistoryItem } from '@/lib/schemas/battle';
import type { InputMode } from '@/lib/schemas/evaluation';

const CLIENT_TIMEOUT_MS = 32_000;

const INTERNAL_ERROR: ClientError = {
  code: 'INTERNAL',
  message: 'Something broke on our side. Your answer is saved.',
  retryable: true,
  fallbackAllowed: false,
  requestId: '',
};

export interface SubmitPayload {
  inputMode: InputMode;
  elapsedSeconds: number;
  overtime: boolean;
  allowFallback?: boolean;
}

export function useBattle() {
  const [state, dispatch] = useReducer(battleReducer, initialBattleState);
  const stateRef = useRef<BattleState>(initialBattleState);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
      inFlightRef.current = false;
    };
  }, []);

  const send = useCallback((action: BattleAction) => {
    stateRef.current = battleReducer(stateRef.current, action);
    dispatch(action);
  }, []);

  const cancelInFlight = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
  }, []);

  const start = useCallback(
    (mission: PublicMission) => {
      cancelInFlight();
      const battleId = crypto.randomUUID();
      if (stateRef.current.status !== 'idle') send({ type: 'RESET' });
      send({ type: 'START', mission, battleId });
    },
    [cancelInFlight, send],
  );

  const setDraft = useCallback(
    (draft: string) => {
      send({ type: 'SET_DRAFT', draft });
    },
    [send],
  );

  const submit = useCallback(
    async (payload: SubmitPayload) => {
      const s = stateRef.current;
      if (!s.mission || !s.battleId) return;
      if (s.status !== 'active' && s.status !== 'error') return;
      if (s.rounds.length >= s.roundNumber || s.pending) return;
      const answer = s.draft.trim();
      if (!answer) return;
      if (inFlightRef.current) return;

      const mission = s.mission;
      const round = mission.rounds[s.roundNumber - 1];
      const conversationHistory: HistoryItem[] = s.rounds.slice(0, 2).map((r) => ({
        roundNumber: r.roundNumber as 1 | 2,
        answerSummary: r.answer.slice(0, 200),
        zorbReplySummary: r.response.zorbReply.slice(0, 280),
        scores: r.response.evaluation,
        receipt: r.response.receipt,
      }));
      const request: BattleTurnRequest = {
        battleId: s.battleId,
        missionId: mission.id,
        roundNumber: s.roundNumber,
        challengeId: round.id,
        studentAnswer: answer,
        inputMode: payload.inputMode,
        elapsedSeconds: Math.min(3600, Math.max(0, payload.elapsedSeconds)),
        conversationHistory,
        allowFallback: payload.allowFallback ?? false,
      };

      inFlightRef.current = true;
      send({ type: 'SUBMIT' });

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, CLIENT_TIMEOUT_MS);

      try {
        const res = await fetch('/api/battle/turn', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        const data: unknown = await res.json().catch(() => null);
        if (!mountedRef.current || abortRef.current !== controller) return;

        if (res.ok) {
          const parsed = BattleTurnResponseSchema.safeParse(data);
          if (parsed.success) {
            send({
              type: 'TURN_RECEIVED',
              response: parsed.data,
              inputMode: request.inputMode,
              answer,
              overtime: payload.overtime,
              elapsedSeconds: request.elapsedSeconds,
            });
          } else {
            send({ type: 'TURN_FAILED', error: INTERNAL_ERROR });
          }
        } else {
          const apiError = ApiErrorSchema.safeParse(data);
          send({ type: 'TURN_FAILED', error: apiError.success ? apiError.data.error : INTERNAL_ERROR });
        }
      } catch {
        if (!mountedRef.current || abortRef.current !== controller) return;
        send({
          type: 'TURN_FAILED',
          error: timedOut
            ? {
                code: 'NETWORK',
                message: 'ZORB took too long to think. Your answer is saved. Try again.',
                retryable: true,
                fallbackAllowed: false,
                requestId: '',
              }
            : {
                code: 'NETWORK',
                message: 'Network problem. Check your connection and try again.',
                retryable: true,
                fallbackAllowed: false,
                requestId: '',
              },
        });
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          abortRef.current = null;
          inFlightRef.current = false;
        }
      }
    },
    [send],
  );

  const acceptPending = useCallback(() => {
    send({ type: 'ACCEPT_PENDING' });
  }, [send]);

  const retryPendingWithAi = useCallback(
    async (payload: SubmitPayload) => {
      if (!stateRef.current.pending) return;
      send({ type: 'DISCARD_PENDING' });
      await submit({ ...payload, allowFallback: false });
    },
    [send, submit],
  );

  const nextRound = useCallback(() => {
    send({ type: 'NEXT_ROUND' });
  }, [send]);

  const abandon = useCallback(() => {
    cancelInFlight();
    send({ type: 'ABANDON' });
  }, [cancelInFlight, send]);

  const reset = useCallback(() => {
    cancelInFlight();
    send({ type: 'RESET' });
  }, [cancelInFlight, send]);

  return { state, start, setDraft, submit, acceptPending, retryPendingWithAi, nextRound, abandon, reset };
}
