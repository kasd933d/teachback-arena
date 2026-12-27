'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ZorbCharacter } from './zorb-character';
import { PATH_TO_DEFEATED } from '@/lib/game/emotions';
import type { ZorbEmotion } from '@/lib/schemas/evaluation';

export interface OutcomeOverlayProps {
  outcome: 'victory' | 'defeat';
  startEmotion: ZorbEmotion;
  finalEmotion?: ZorbEmotion;
  onDone: () => void;
}

export function OutcomeOverlay({ outcome, startEmotion, finalEmotion, onDone }: OutcomeOverlayProps) {
  const reduce = useReducedMotion();
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const sequence = useMemo<ZorbEmotion[]>(() => {
    if (outcome === 'victory') return [startEmotion, ...PATH_TO_DEFEATED[startEmotion]];
    return [startEmotion, (finalEmotion ?? startEmotion) as ZorbEmotion];
  }, [outcome, startEmotion, finalEmotion]);

  const [idx, setIdx] = useState(0);
  const currentEmotion = sequence[Math.min(idx, sequence.length - 1)] ?? startEmotion;

  useEffect(() => {
    if (reduce) {
      const t = window.setTimeout(() => onDoneRef.current(), 700);
      return () => window.clearTimeout(t);
    }
    const timers: number[] = [];
    if (outcome === 'victory') {
      const stepMs = 500;
      sequence.slice(1).forEach((_, i) => {
        timers.push(window.setTimeout(() => setIdx(i + 1), stepMs * (i + 1)));
      });
      timers.push(window.setTimeout(() => onDoneRef.current(), stepMs * (sequence.length - 1) + 1000));
    } else {
      timers.push(window.setTimeout(() => onDoneRef.current(), 1800));
    }
    return () => timers.forEach(window.clearTimeout);
  }, [outcome, sequence, reduce]);

  const title = outcome === 'victory' ? 'ZORB SURRENDERED!' : 'ZORB SURVIVED THIS BATTLE!';
  const quote =
    outcome === 'victory'
      ? 'I surrender. You win, teacher!'
      : 'ZORB survived this battle! But now you know what to improve. Ready for round two?';
  const confetti = outcome === 'victory';

  return (
    <div
      className="tba-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-title"
    >
      {confetti && (
        <div className="tba-confetti-layer" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              className="tba-confetti"
              style={{
                left: `${(i * 4.3) % 100}%`,
                animationDelay: `${(i % 8) * 0.08}s`,
                background: i % 3 === 0 ? '#00f5d4' : i % 3 === 1 ? '#f15bb5' : '#9b5de5',
              }}
            />
          ))}
        </div>
      )}
      <motion.div
        className="tba-modal"
        initial={reduce ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        <div className="tba-report-zorb-stage">
          <motion.div
            animate={
              outcome === 'defeat' && !reduce
                ? { rotate: [0, -4, 4, -3, 3, 0], y: [0, 4, 0] }
                : undefined
            }
            transition={{ duration: 1, ease: 'easeInOut' }}
          >
            <ZorbCharacter emotion={currentEmotion} />
          </motion.div>
        </div>
        <h2 id="outcome-title" className="tba-modal-title">
          {title}
        </h2>
        <p className="tba-bubble-quote">“{quote}”</p>
        <div className="tba-modal-actions" style={{ marginTop: 18 }}>
          <button type="button" className="tba-primary-btn" onClick={() => onDoneRef.current()}>
            Skip to results
          </button>
        </div>
      </motion.div>
    </div>
  );
}
