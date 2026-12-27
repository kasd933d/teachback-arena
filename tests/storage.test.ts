import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PROFILE,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  KEYS,
  applyBattleToProfile,
  applyBattleToProgress,
  readProfile,
  readProgress,
  readSettings,
  resetAllStores,
  writeProfile,
  writeProgress,
  writeSettings,
} from '@/lib/storage/local-storage';
import type { BattleSummary } from '@/lib/schemas/storage';

function makeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: vi.fn((k: string) => (data.has(k) ? data.get(k)! : null)),
    setItem: vi.fn((k: string, v: string) => {
      data.set(k, v);
    }),
    removeItem: vi.fn((k: string) => {
      data.delete(k);
    }),
    clear: vi.fn(() => data.clear()),
    key: vi.fn(() => null),
    get length() {
      return data.size;
    },
  };
}

let storage: ReturnType<typeof makeStorage>;

beforeEach(() => {
  storage = makeStorage();
  vi.stubGlobal('window', { localStorage: storage });
});

const summary = (id: string, missionId: string, overallScore: number, outcome: 'victory' | 'defeat' = 'victory'): BattleSummary => ({
  battleId: id,
  missionId,
  overallScore,
  outcome,
  xp: 42,
  provisional: false,
  completedAt: '2026-12-27T12:00:00.000Z',
});

describe('corrupt localStorage recovery', () => {
  const readers = [
    { name: 'profile', key: KEYS.profile, read: readProfile, fallback: DEFAULT_PROFILE },
    { name: 'progress', key: KEYS.progress, read: readProgress, fallback: DEFAULT_PROGRESS },
    { name: 'settings', key: KEYS.settings, read: readSettings, fallback: DEFAULT_SETTINGS },
  ] as const;

  for (const r of readers) {
    it(`${r.name}: invalid JSON returns the fallback and removes the key`, () => {
      storage.data.set(r.key, '{not valid json');
      expect(r.read()).toEqual(r.fallback);
      expect(storage.removeItem).toHaveBeenCalledWith(r.key);
      expect(storage.data.has(r.key)).toBe(false);
    });

    it(`${r.name}: valid JSON with the wrong shape returns the fallback and removes the key`, () => {
      storage.data.set(r.key, JSON.stringify({ version: 1, wrong: true }));
      expect(r.read()).toEqual(r.fallback);
      expect(storage.removeItem).toHaveBeenCalledWith(r.key);
      expect(storage.data.has(r.key)).toBe(false);
    });

    it(`${r.name}: old version returns the fallback and removes the key`, () => {
      storage.data.set(r.key, JSON.stringify({ ...r.fallback, version: 2 }));
      expect(r.read()).toEqual(r.fallback);
      expect(storage.data.has(r.key)).toBe(false);
    });

    it(`${r.name}: missing key returns the fallback`, () => {
      expect(r.read()).toEqual(r.fallback);
      expect(storage.removeItem).not.toHaveBeenCalled();
    });
  }

  it('returns the fallback when localStorage.getItem throws', () => {
    storage.getItem.mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readProfile()).toEqual(DEFAULT_PROFILE);
    expect(readProgress()).toEqual(DEFAULT_PROGRESS);
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('swallows removeItem failures while recovering from corrupt data', () => {
    storage.data.set(KEYS.profile, 'bad');
    storage.removeItem.mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readProfile()).toEqual(DEFAULT_PROFILE);
  });
});

describe('reads and writes', () => {
  it('round-trips valid values for each key', () => {
    const profile = { version: 1 as const, totalXp: 120, completedBattles: 2 };
    const progress = { ...DEFAULT_PROGRESS, bestScores: { 'api-master': 88 } };
    const settings = { version: 1 as const, muted: true };

    expect(writeProfile(profile)).toBe(true);
    expect(writeProgress(progress)).toBe(true);
    expect(writeSettings(settings)).toBe(true);

    expect(storage.data.get(KEYS.profile)).toBe(JSON.stringify(profile));
    expect(storage.data.get(KEYS.progress)).toBe(JSON.stringify(progress));
    expect(storage.data.get(KEYS.settings)).toBe(JSON.stringify(settings));
    expect(readProfile()).toEqual(profile);
    expect(readProgress()).toEqual(progress);
    expect(readSettings()).toEqual(settings);
  });

  it('returns false and does not throw when setItem fails (quota or private mode)', () => {
    storage.setItem.mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(writeProfile(DEFAULT_PROFILE)).toBe(false);
    expect(writeProgress(DEFAULT_PROGRESS)).toBe(false);
    expect(writeSettings(DEFAULT_SETTINGS)).toBe(false);
  });

  it('resetAllStores removes every key', () => {
    storage.data.set(KEYS.profile, '{}');
    storage.data.set(KEYS.progress, '{}');
    storage.data.set(KEYS.settings, '{}');
    expect(resetAllStores()).toBe(true);
    expect(storage.data.size).toBe(0);
  });

  it('resetAllStores returns false if removal fails', () => {
    storage.removeItem.mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(resetAllStores()).toBe(false);
  });
});

describe('progress and profile updates', () => {
  const id1 = '11111111-1111-4111-8111-111111111111';
  const id2 = '22222222-2222-4222-8222-222222222222';

  it('keeps the best score and increments the completed count', () => {
    const first = applyBattleToProgress(DEFAULT_PROGRESS, summary(id1, 'api-master', 80));
    expect(first.bestScores['api-master']).toBe(80);
    expect(first.metrics.battlesCompleted).toBe(1);

    const lower = applyBattleToProgress(first, summary(id2, 'api-master', 60, 'defeat'));
    expect(lower.bestScores['api-master']).toBe(80);
    expect(lower.metrics.battlesCompleted).toBe(2);

    const higher = applyBattleToProgress(lower, summary('33333333-3333-4333-8333-333333333333', 'api-master', 95));
    expect(higher.bestScores['api-master']).toBe(95);
  });

  it('is idempotent for the same battle id', () => {
    const first = applyBattleToProgress(DEFAULT_PROGRESS, summary(id1, 'api-master', 80));
    const again = applyBattleToProgress(first, summary(id1, 'api-master', 80));
    expect(again).toBe(first);
    expect(again.metrics.battlesCompleted).toBe(1);
  });

  it('caps recent battles at 10', () => {
    let progress = DEFAULT_PROGRESS;
    for (let i = 0; i < 12; i++) {
      const id = `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`;
      progress = applyBattleToProgress(progress, summary(id, 'api-master', 70 + i));
    }
    expect(progress.recentBattles).toHaveLength(10);
    expect(progress.recentBattles[0].overallScore).toBe(81);
  });

  it('adds XP to the profile and rounds it', () => {
    const next = applyBattleToProfile({ version: 1, totalXp: 10, completedBattles: 1 }, 42.6);
    expect(next).toEqual({ version: 1, totalXp: 53, completedBattles: 2 });
    expect(applyBattleToProfile(next, -5).totalXp).toBe(53);
  });
});
