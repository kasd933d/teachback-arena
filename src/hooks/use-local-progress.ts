'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PROGRESS,
  DEFAULT_PROFILE,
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
import type { BattleSummary, Profile, Progress } from '@/lib/schemas/storage';
import type { InputMode } from '@/lib/schemas/evaluation';

export function useLocalProgress() {
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [progress, setProgress] = useState<Progress>(DEFAULT_PROGRESS);
  const [muted, setMutedState] = useState(false);

  const profileRef = useRef(profile);
  const progressRef = useRef(progress);

  useEffect(() => {
    const p = readProfile();
    const pr = readProgress();
    const s = readSettings();
    profileRef.current = p;
    progressRef.current = pr;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProfile(p);
    setProgress(pr);
    setMutedState(s.muted);
    setLoaded(true);
  }, []);

  const commitProgress = useCallback((next: Progress) => {
    progressRef.current = next;
    setProgress(next);
    writeProgress(next);
  }, []);

  const commitProfile = useCallback((next: Profile) => {
    profileRef.current = next;
    setProfile(next);
    writeProfile(next);
  }, []);

  const recordBattleStart = useCallback(
    (missionId: string) => {
      const prev = progressRef.current;
      commitProgress({
        ...prev,
        metrics: {
          ...prev.metrics,
          battlesStarted: prev.metrics.battlesStarted + 1,
          replays: prev.metrics.replays + (prev.bestScores[missionId] !== undefined ? 1 : 0),
        },
      });
    },
    [commitProgress],
  );

  const recordRound = useCallback(
    (inputMode: InputMode) => {
      const prev = progressRef.current;
      commitProgress({
        ...prev,
        metrics: {
          ...prev.metrics,
          roundsCompleted: prev.metrics.roundsCompleted + 1,
          voiceAnswers: prev.metrics.voiceAnswers + (inputMode === 'voice' ? 1 : 0),
          textAnswers: prev.metrics.textAnswers + (inputMode === 'text' ? 1 : 0),
        },
      });
    },
    [commitProgress],
  );

  const recordBattle = useCallback(
    (summary: BattleSummary, xp: number, seconds: number) => {
      const prevProgress = progressRef.current;
      if (prevProgress.recordedBattleIds.includes(summary.battleId)) return;
      const nextProgress = applyBattleToProgress(prevProgress, summary);
      commitProgress({
        ...nextProgress,
        metrics: {
          ...nextProgress.metrics,
          secondsInCompletedBattles: nextProgress.metrics.secondsInCompletedBattles + Math.max(0, Math.round(seconds)),
        },
      });
      commitProfile(applyBattleToProfile(profileRef.current, xp));
    },
    [commitProgress, commitProfile],
  );

  const setMuted = useCallback((next: boolean) => {
    setMutedState(next);
    writeSettings({ version: 1, muted: next });
  }, []);

  const reset = useCallback(() => {
    resetAllStores();
    commitProfile(DEFAULT_PROFILE);
    commitProgress(DEFAULT_PROGRESS);
    setMutedState(false);
  }, [commitProfile, commitProgress]);

  return { loaded, profile, progress, muted, setMuted, recordBattleStart, recordRound, recordBattle, reset };
}
