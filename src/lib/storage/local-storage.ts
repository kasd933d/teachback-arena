import type { z } from 'zod';
import {
  ProgressSchema,
  ProfileSchema,
  SettingsSchema,
  type BattleSummary,
  type Profile,
  type Progress,
  type Settings,
} from '@/lib/schemas/storage';

export const KEYS = {
  profile: 'teachback-arena:v1:profile',
  progress: 'teachback-arena:v1:progress',
  settings: 'teachback-arena:v1:settings',
} as const;

export const DEFAULT_PROFILE: Profile = { version: 1, totalXp: 0, completedBattles: 0 };
export const DEFAULT_PROGRESS: Progress = {
  version: 1,
  bestScores: {},
  recentBattles: [],
  recordedBattleIds: [],
  metrics: {
    battlesStarted: 0, battlesCompleted: 0, roundsCompleted: 0, replays: 0,
    voiceAnswers: 0, textAnswers: 0, secondsInCompletedBattles: 0,
  },
};
export const DEFAULT_SETTINGS: Settings = { version: 1, muted: false };

export function readStore<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    window.localStorage.removeItem(key); // corrupt or old shape: recover
    return fallback;
  } catch {
    try { window.localStorage.removeItem(key); } catch { /* storage unavailable */ }
    return fallback;
  }
}

export function writeStore<T>(key: string, value: T): boolean {
  try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; } // private mode or quota: keep playing in memory
}

export const readProfile = () => readStore(KEYS.profile, ProfileSchema, DEFAULT_PROFILE);
export const readProgress = () => readStore(KEYS.progress, ProgressSchema, DEFAULT_PROGRESS);
export const readSettings = () => readStore(KEYS.settings, SettingsSchema, DEFAULT_SETTINGS);

export const writeProfile = (p: Profile) => writeStore(KEYS.profile, p);
export const writeProgress = (p: Progress) => writeStore(KEYS.progress, p);
export const writeSettings = (s: Settings) => writeStore(KEYS.settings, s);

export function resetAllStores(): boolean {
  let ok = true;
  for (const key of Object.values(KEYS)) {
    try { window.localStorage.removeItem(key); } catch { ok = false; }
  }
  return ok;
}

/** Pure update: returns the same object when the battle was already recorded (idempotent). */
export function applyBattleToProgress(progress: Progress, summary: BattleSummary): Progress {
  if (progress.recordedBattleIds.includes(summary.battleId)) return progress;
  const prevBest = progress.bestScores[summary.missionId];
  return {
    ...progress,
    bestScores: {
      ...progress.bestScores,
      [summary.missionId]: prevBest === undefined ? summary.overallScore : Math.max(prevBest, summary.overallScore),
    },
    recentBattles: [summary, ...progress.recentBattles].slice(0, 10),
    recordedBattleIds: [...progress.recordedBattleIds, summary.battleId].slice(-50),
    metrics: { ...progress.metrics, battlesCompleted: progress.metrics.battlesCompleted + 1 },
  };
}

export function applyBattleToProfile(profile: Profile, xp: number): Profile {
  return { ...profile, totalXp: profile.totalXp + Math.max(0, Math.round(xp)), completedBattles: profile.completedBattles + 1 };
}
