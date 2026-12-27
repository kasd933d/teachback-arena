import type { BattleTurnResponse, ApiError, NextRoundPreview } from '@/lib/schemas/battle';
import type { BattleStatus, InputMode, RoundNumber, ZorbEmotion } from '@/lib/schemas/evaluation';
import { nextCombo, roundXp, INITIAL_COMBO, type ComboState } from './xp';

/** Public mission shape reaching the browser. */
export interface PublicMission {
  id: string;
  title: string;
  description: string;
  subject: string;
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  introLine: string;
  rounds: {
    id: string;
    roundNumber: RoundNumber;
    title: string;
    challengePrompt: string;
    timeLimitSeconds: number;
  }[];
}

export interface CompletedRound {
  roundNumber: RoundNumber;
  inputMode: InputMode;
  answer: string;
  response: BattleTurnResponse;
  xp: number;
  overtime: boolean;
  elapsedSeconds: number;
}

export type ClientError =
  | ApiError['error']
  | { code: 'NETWORK'; message: string; retryable: true; fallbackAllowed: false; requestId: '' };

export interface BattleState {
  status: BattleStatus;
  battleId: string | null;
  mission: PublicMission | null;
  roundNumber: RoundNumber;
  emotion: ZorbEmotion;
  draft: string;
  rounds: CompletedRound[];
  pending: Omit<CompletedRound, 'xp'> | null; // practice score awaiting acceptance
  combo: ComboState;
  error: ClientError | null;
  failedAttempts: number;
}

export const initialBattleState: BattleState = {
  status: 'idle',
  battleId: null,
  mission: null,
  roundNumber: 1,
  emotion: 'confused',
  draft: '',
  rounds: [],
  pending: null,
  combo: INITIAL_COMBO,
  error: null,
  failedAttempts: 0,
};

export type BattleAction =
  | { type: 'START'; mission: PublicMission; battleId: string }
  | { type: 'SET_DRAFT'; draft: string }
  | { type: 'SUBMIT' }
  | {
      type: 'TURN_RECEIVED';
      response: BattleTurnResponse;
      inputMode: InputMode;
      answer: string;
      overtime: boolean;
      elapsedSeconds: number;
    }
  | { type: 'ACCEPT_PENDING' }
  | { type: 'DISCARD_PENDING' }
  | { type: 'TURN_FAILED'; error: ClientError }
  | { type: 'NEXT_ROUND' }
  | { type: 'ABANDON' }
  | { type: 'RESET' };

/** Derived values: never stored. */
export const meterValue = (s: BattleState) => s.rounds[s.rounds.length - 1]?.response.understandingPercent ?? 0;
export const battleXp = (s: BattleState) => s.rounds.reduce((t, r) => t + r.xp, 0);
export const isRoundCommitted = (s: BattleState) => s.rounds.length >= s.roundNumber;
export const currentCompletedRound = (s: BattleState): CompletedRound | null =>
  isRoundCommitted(s) ? s.rounds[s.roundNumber - 1] ?? null : null;

export function mergeMisconceptions(rounds: readonly CompletedRound[]) {
  const map = new Map<string, BattleTurnResponse['misconceptionUpdates'][number]>();
  for (const r of rounds) for (const u of r.response.misconceptionUpdates) map.set(u.misconceptionId, u);
  return map;
}

export function allConceptsDemonstrated(rounds: readonly CompletedRound[]): string[] {
  return Array.from(new Set(rounds.flatMap((r) => r.response.conceptsDemonstrated)));
}

function commit(state: BattleState, entry: Omit<CompletedRound, 'xp'>): BattleState {
  const combo = nextCombo(state.combo, entry.response.evaluation.overall);
  const xp = roundXp(entry.response.evaluation.overall, combo, entry.overtime);
  const round: CompletedRound = { ...entry, xp };
  const rounds = [...state.rounds, round];
  return {
    ...state,
    rounds,
    combo,
    emotion: entry.response.emotion,
    pending: null,
    error: null,
    draft: '',
    status: rounds.length >= 3 ? 'completed' : 'active',
  };
}

export function battleReducer(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case 'START': {
      if (state.status !== 'idle') return state;
      return {
        ...initialBattleState,
        status: 'active',
        battleId: action.battleId,
        mission: action.mission,
        combo: INITIAL_COMBO,
      };
    }
    case 'SET_DRAFT': {
      if (state.status !== 'active' && state.status !== 'error') return state;
      if (state.draft === action.draft) return state;
      return { ...state, draft: action.draft };
    }
    case 'SUBMIT': {
      if (state.status !== 'active' && state.status !== 'error') return state;
      if (isRoundCommitted(state) || state.pending) return state;
      if (!state.draft.trim()) return state;
      return { ...state, status: 'processing', error: null };
    }
    case 'TURN_RECEIVED': {
      if (state.status !== 'processing') return state;
      if (!state.battleId || action.response.battleId !== state.battleId) return state;
      if (action.response.roundNumber !== state.roundNumber) return state;
      if (isRoundCommitted(state)) return state;
      const entry: Omit<CompletedRound, 'xp'> = {
        roundNumber: state.roundNumber,
        inputMode: action.inputMode,
        answer: action.answer,
        response: action.response,
        overtime: action.overtime,
        elapsedSeconds: action.elapsedSeconds,
      };
      if (action.response.source === 'fallback') {
        return { ...state, status: 'active', pending: entry, error: null };
      }
      return commit(state, entry);
    }
    case 'ACCEPT_PENDING': {
      if (!state.pending) return state;
      if (isRoundCommitted(state)) return state;
      return commit(state, state.pending);
    }
    case 'DISCARD_PENDING': {
      if (!state.pending) return state;
      return { ...state, pending: null };
    }
    case 'TURN_FAILED': {
      if (state.status !== 'processing') return state;
      return { ...state, status: 'error', error: action.error, failedAttempts: state.failedAttempts + 1 };
    }
    case 'NEXT_ROUND': {
      if (!isRoundCommitted(state)) return state;
      if (state.roundNumber >= 3) return state;
      const next = (state.roundNumber + 1) as RoundNumber;
      return { ...state, roundNumber: next, draft: '', error: null, status: 'active', pending: null };
    }
    case 'ABANDON': {
      if (state.status !== 'active' && state.status !== 'error') return state;
      return { ...state, status: 'abandoned', pending: null };
    }
    case 'RESET':
      return initialBattleState;
    default:
      return state;
  }
}

/** Small helper for the next round preview type used by UI components. */
export type { NextRoundPreview };
