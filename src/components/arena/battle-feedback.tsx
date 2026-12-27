'use client';

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { CompletedRound } from '@/lib/game/game-state';
import type { DimensionScores } from '@/lib/schemas/evaluation';
import { ScoreBreakdown } from '@/components/results/score-breakdown';

export interface BattleFeedbackProps {
  round: CompletedRound;
  pending?: boolean;
  practice?: Omit<CompletedRound, 'xp'> | null;
  isLastRound: boolean;
  onNext: () => void;
  onAcceptPending: () => void;
  onRetryPending: () => void;
}

export function BattleFeedback({
  round,
  pending = false,
  practice = null,
  isLastRound,
  onNext,
  onAcceptPending,
  onRetryPending,
}: BattleFeedbackProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const data = pending && practice ? practice : round;
  const dimScores: DimensionScores = {
    accuracy: data.response.evaluation.accuracy,
    clarity: data.response.evaluation.clarity,
    examples: data.response.evaluation.examples,
    followUpHandling: data.response.evaluation.followUpHandling,
  };

  useEffect(() => {
    ref.current?.focus();
  }, [round.roundNumber, pending]);

  return (
    <motion.section
      ref={ref}
      className="tba-panel tba-corners tba-feedback"
      tabIndex={-1}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      aria-label={`Round ${data.roundNumber} feedback`}
    >
      <div className="tba-feedback-head">
        <div>
          <p className="tba-kicker">
            {pending ? 'Practice score · AI unavailable' : `Round ${data.roundNumber} complete`}
          </p>
          <h2 className="tba-feedback-title">
            {pending ? 'Practice score' : `${data.response.evaluation.overall}/100`}
          </h2>
        </div>
        <div className="tba-feedback-xp">
          {pending ? (
            <span className="tba-feedback-xp-num">—</span>
          ) : (
            <motion.span
              className="tba-feedback-xp-num"
              initial={reduce ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              +{round.xp} XP
            </motion.span>
          )}
        </div>
      </div>

      <div className="tba-feedback-reaction">
        <span className="tba-kicker">ZORB reaction</span>
        <p className="tba-feedback-quote">“{data.response.zorbReply}”</p>
      </div>

      <ScoreBreakdown scores={dimScores} />

      {data.response.coachTip && (
        <div className="tba-feedback-tip">
          <span className="tba-kicker">Coach tip</span>
          <p>{data.response.coachTip}</p>
        </div>
      )}

      <div className="tba-feedback-actions">
        {pending ? (
          <>
            <button type="button" className="tba-primary-btn" onClick={onAcceptPending}>
              Accept and continue
            </button>
            <button type="button" className="tba-secondary-btn" onClick={onRetryPending}>
              Retry with AI
            </button>
          </>
        ) : (
          <button type="button" className="tba-primary-btn" onClick={onNext}>
            {isLastRound ? 'See results' : 'Next round'}
          </button>
        )}
      </div>
    </motion.section>
  );
}
