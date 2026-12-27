'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CodeIcon, LeafIcon, NetworkIcon } from '@/components/shared/icons';
import type { PublicMission } from '@/lib/game/game-state';

const EMBLEMS = [CodeIcon, NetworkIcon, LeafIcon];
const ACCENTS = ['cyan', 'violet', 'magenta'] as const;

export interface MissionSelectProps {
  missions: PublicMission[];
  bestScores: Record<string, number>;
  totalXp: number;
  onPick: (mission: PublicMission) => void;
  onResetProgress: () => void;
  storageUnavailable?: boolean;
}

export function MissionSelect({
  missions,
  bestScores,
  totalXp,
  onPick,
  onResetProgress,
  storageUnavailable = false,
}: MissionSelectProps) {
  const reduce = useReducedMotion();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <section className="tba-shell" aria-label="Mission select">
      <header className="tba-hero">
        <div className="tba-hero-grid">
          <div className="tba-hero-copy">
            <span className="tba-kicker">Mission select</span>
            <h1 className="tba-display">Choose your battle</h1>
            <p className="tba-sub">
              Pick a mission. Teach ZORB what you know. Clear the misconception before the timer runs out.
            </p>
            <div className="tba-hero-meta">
              <span className="tba-pill">
                <span className="tba-mono-num">{totalXp}</span> Total XP
              </span>
              {!storageUnavailable && (
                confirmReset ? (
                  <span className="tba-pill" role="alert">
                    Reset all progress?
                    <button
                      type="button"
                      className="tba-secondary-btn"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      className="tba-secondary-btn"
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="tba-secondary-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    Reset progress
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="tba-mission-grid">
        {missions.map((mission, index) => {
          const Emblem = EMBLEMS[index % EMBLEMS.length];
          const accent = ACCENTS[index % ACCENTS.length];
          const best = bestScores[mission.id];
          return (
            <motion.button
              key={mission.id}
              type="button"
              className={`tba-mission-card tba-accent-${accent}`}
              data-custom={false}
              onClick={() => onPick(mission)}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: reduce ? 0 : index * 0.06 }}
              whileHover={reduce ? undefined : { y: -4 }}
            >
              <div className="tba-card-select-btn">
                <Emblem size={28} className="tba-emblem" />
                <span className="tba-kicker">{mission.subject}</span>
                <h3 className="tba-card-title">{mission.title}</h3>
                <p className="tba-card-copy tba-alien-italic">&ldquo;{mission.description}&rdquo;</p>
                <div className="tba-card-foot">
                  <span className="tba-difficulty">{mission.difficulty}</span>
                  <span className="tba-best-score">
                    {typeof best === 'number' ? `Best ${best}` : 'New mission'}
                  </span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
