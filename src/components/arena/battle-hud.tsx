'use client';

import { ZapIcon } from '@/components/shared/icons';
import { UnderstandingMeter } from './understanding-meter';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface BattleHudProps {
  missionTitle: string;
  roundNumber: 1 | 2 | 3;
  roundsCompleted: number;
  xp: number;
  understanding: number;
  comboMultiplier: number;
  currentCombo: number;
  remaining: number;
  overtime: boolean;
  warning: boolean;
}

export function BattleHud({
  missionTitle,
  roundNumber,
  roundsCompleted,
  xp,
  understanding,
  comboMultiplier,
  currentCombo,
  remaining,
  overtime,
  warning,
}: BattleHudProps) {
  return (
    <section className="tba-hud-grid" aria-label="Battle status">
      <div className="tba-hud-card">
        <div className="tba-hud-head">
          <span>Round {roundNumber} of 3</span>
          <span>{missionTitle}</span>
        </div>
        <div className="tba-pip-row" aria-label={`${roundsCompleted} of 3 rounds completed`}>
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`tba-pip${n <= roundsCompleted ? ' done' : n === roundNumber ? ' current' : ''}`}
            />
          ))}
          <span className="tba-sr-only">{roundsCompleted} of 3 rounds completed</span>
        </div>
      </div>

      <div className="tba-hud-card">
        <div className="tba-hud-head">
          <span>Timer</span>
          <span className="tba-sr-only">60 second soft limit</span>
        </div>
        <div className={`tba-hud-value tba-mono-num${overtime ? ' amber' : warning ? ' tba-timer-warning' : ''}`}>
          {overtime ? 'Overtime' : formatClock(remaining)}
        </div>
      </div>

      <div className="tba-hud-card">
        <div className="tba-hud-head">
          <span>Battle XP</span>
          <ZapIcon size={14} />
        </div>
        <div className="tba-hud-value cyan tba-mono-num">{xp} XP</div>
      </div>

      <div className="tba-hud-card">
        <div className="tba-hud-head">
          <span>Combo</span>
          <span
            className={`tba-combo-pill${currentCombo >= 2 ? ' is-hot' : ''}`}
            aria-label={`Combo multiplier ${comboMultiplier} times${currentCombo === 0 ? ', inactive' : ''}`}
          >
            {currentCombo === 0 ? 'Combo off' : `Combo x${comboMultiplier}`}
          </span>
        </div>
        <div className="tba-hud-value magenta tba-mono-num">
          {currentCombo === 0 ? '—' : `x${comboMultiplier}`}
        </div>
      </div>

      <div className="tba-hud-card understanding span-2">
        <UnderstandingMeter value={understanding} />
      </div>
    </section>
  );
}
