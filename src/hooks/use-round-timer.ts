'use client';

import { useEffect, useRef, useState } from 'react';

export function useRoundTimer({ roundKey, seconds, running }: { roundKey: string; seconds: number; running: boolean }) {
  const used = useRef(0); // ms accumulated in earlier running spans
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    used.current = 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setElapsedMs(0);
  }, [roundKey]);

  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now();
    const tick = () => setElapsedMs(used.current + performance.now() - startedAt);
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(id);
      used.current += performance.now() - startedAt;
    };
  }, [running, roundKey]);

  const elapsedSeconds = Math.round(elapsedMs / 1000);
  return {
    elapsedSeconds,
    remaining: Math.max(0, seconds - elapsedSeconds),
    overtime: elapsedSeconds > seconds,
  };
}
