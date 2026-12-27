'use client';

import { motion, useReducedMotion } from 'motion/react';

export function RoundChallenge({
  roundNumber,
  title,
  challengePrompt,
  timeLimitSeconds,
}: {
  roundNumber: 1 | 2 | 3;
  title: string;
  challengePrompt: string;
  timeLimitSeconds: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className="tba-panel tba-corners tba-challenge"
      initial={reduce ? false : { opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      aria-label={`Round ${roundNumber} challenge`}
    >
      <div className="tba-challenge-meta">
        <span className="tba-tag">
          Round {roundNumber} · {title}
        </span>
        <span className="tba-kicker">Soft limit · {timeLimitSeconds}s</span>
      </div>
      <p className="tba-challenge-prompt">{challengePrompt}</p>
    </motion.section>
  );
}
