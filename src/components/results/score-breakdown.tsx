'use client';

import type { DimensionScores } from '@/lib/schemas/evaluation';

const LABELS: { key: keyof DimensionScores; label: string }[] = [
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'examples', label: 'Examples' },
  { key: 'followUpHandling', label: 'Handling questions' },
];

export function ScoreBreakdown({ scores }: { scores: DimensionScores }) {
  return (
    <div className="tba-score-bars" role="list" aria-label="Dimension scores">
      {LABELS.map(({ key, label }) => {
        const v = Math.min(100, Math.max(0, scores[key]));
        return (
          <div key={key} className="tba-score-row" role="listitem">
            <span className="tba-score-name">{label}</span>
            <div className="tba-score-track" aria-hidden="true">
              <div className="tba-score-fill" style={{ width: `${v}%` }} />
            </div>
            <span className="tba-score-num tba-mono-num">{v}</span>
          </div>
        );
      })}
    </div>
  );
}
