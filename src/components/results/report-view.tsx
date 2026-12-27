'use client';

import { TrophyIcon, CopyIcon } from '@/components/shared/icons';
import type { FinalReport } from '@/lib/schemas/report';

function rankFor(score: number): 'S' | 'A' | 'B' | 'C' {
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  return 'C';
}

const GAUGE_COLORS: Record<string, string> = {
  accuracy: '#00f5d4',
  clarity: '#9b5de5',
  examples: '#f15bb5',
  followUpHandling: '#4dffe7',
};

const GAUGE_LABELS: Record<string, string> = {
  accuracy: 'Accuracy',
  clarity: 'Clarity',
  examples: 'Examples',
  followUpHandling: 'Handling questions',
};

const REASON_LABELS: Record<string, string> = {
  score_below_threshold: 'Overall score below 70',
  critical_misconception_unresolved: 'A key misconception stayed unresolved',
  required_concept_missing: 'A required concept was missing',
};

export interface ReportViewProps {
  report: FinalReport;
  missionTitle: string;
  totalXp: number;
  onNewMission: () => void;
  onShare: () => void;
}

export function ReportView({ report, missionTitle, totalXp, onNewMission, onShare }: ReportViewProps) {
  const rank = rankFor(report.overallScore);
  const rankClass = rank === 'B' ? 'rank-b' : rank === 'C' ? 'rank-c' : '';
  const victory = report.outcome === 'victory';

  const gauges: { key: string; value: number }[] = [
    { key: 'accuracy', value: report.accuracy },
    { key: 'clarity', value: report.clarity },
    { key: 'examples', value: report.examples },
    { key: 'followUpHandling', value: report.followUpHandling },
  ];

  return (
    <div className="tba-report-board tba-corners">
      <div className="tba-report-head">
        <div>
          <span className="tba-kicker">{missionTitle}</span>
          <h1 className="tba-report-title">
            {victory ? 'Victory' : 'Defeat'} · Battle report
          </h1>
          <p className="tba-zorb-quote-footer">
            {victory
              ? '“I surrender. You win, teacher!”'
              : '“ZORB survived this battle! But now you know what to improve.”'}
          </p>
        </div>
        <div className="tba-rank-cluster" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className={`tba-rank-badge ${rankClass}`} aria-label={`Rank ${rank}`}>
            {rank}
          </div>
          <div>
            <p className="tba-kicker">Overall score</p>
            <p className="tba-xp-big">{report.overallScore}/100</p>
            <p className="tba-kicker" style={{ marginTop: 6 }}>
              Total XP: <span className="tba-mono-num">{totalXp}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="tba-report-grid">
        <div className="tba-report-section">
          <h2>Score gauges</h2>
          <div className="tba-gauges-grid">
            {gauges.map(({ key, value }) => {
              const color = GAUGE_COLORS[key];
              const circumference = 2 * Math.PI * 42;
              const dash = (value / 100) * circumference;
              return (
                <div key={key} className="tba-gauge-card" style={{ ['--gauge-color' as string]: color }}>
                  <div className="tba-gauge-ring">
                    <svg viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(181,198,255,0.14)" strokeWidth="8" />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke={color}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${dash} ${circumference - dash}`}
                      />
                    </svg>
                    <div className="tba-gauge-center">
                      <span className="tba-gauge-num">{value}</span>
                    </div>
                  </div>
                  <p className="tba-gauge-name">{GAUGE_LABELS[key]}</p>
                </div>
              );
            })}
          </div>

          <div className="tba-xp-breakdown">
            <div className="tba-breakdown-row">
              <span>Accuracy</span>
              <strong>{report.accuracy}</strong>
            </div>
            <div className="tba-breakdown-row">
              <span>Clarity</span>
              <strong>{report.clarity}</strong>
            </div>
            <div className="tba-breakdown-row">
              <span>Examples</span>
              <strong>{report.examples}</strong>
            </div>
            <div className="tba-breakdown-row">
              <span>Handling questions</span>
              <strong>{report.followUpHandling}</strong>
            </div>
          </div>
        </div>

        <div className="tba-report-section">
          <h2>Strengths</h2>
          <ul className="tba-report-list">
            {report.strengths.map((s, i) => (
              <li key={i} className="is-cleared">
                <span>✓</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>

          <h2>Areas to improve</h2>
          <ul className="tba-report-list">
            {report.areasToImprove.map((s, i) => (
              <li key={i} className="is-remaining">
                <span>!</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>

          <h2>Improved explanation</h2>
          <p className="tba-improved-explanation">{report.improvedExplanation}</p>

          <h2>Learning summary</h2>
          <p className="tba-zorb-quote-footer" style={{ color: '#e8f0ff', fontStyle: 'normal' }}>
            {report.learningSummary}
          </p>

          {report.misconceptionsCleared.length > 0 && (
            <>
              <h2>Cleared misconceptions</h2>
              <ul className="tba-report-list">
                {report.misconceptionsCleared.map((m) => (
                  <li key={m.id} className="is-cleared">
                    <span>✓</span>
                    <div>
                      <strong>{m.claim}</strong>
                      <span className="tba-list-sub">{m.correctUnderstanding}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {report.misconceptionsRemaining.length > 0 && (
            <>
              <h2>Remaining misconceptions</h2>
              <ul className="tba-report-list">
                {report.misconceptionsRemaining.map((m) => (
                  <li key={m.id} className="is-remaining">
                    <span>!</span>
                    <div>
                      <strong>{m.claim}</strong>
                      <span className="tba-list-sub">{m.correctUnderstanding}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {!victory && report.outcomeReasons.length > 0 && (
            <>
              <h2>Why not a victory</h2>
              <ul className="tba-report-error-reasons">
                {report.outcomeReasons.map((r) => (
                  <li key={r}>{REASON_LABELS[r] ?? r}</li>
                ))}
              </ul>
            </>
          )}

          {report.provisional && (
            <p className="tba-modal-note">
              Practice scoring was used in at least one round. Scores may differ from a live AI grade.
            </p>
          )}
        </div>
      </div>

      <div className="tba-report-actions">
        <button type="button" className="tba-primary-btn" onClick={onNewMission}>
          <TrophyIcon size={16} /> New mission
        </button>
        <button type="button" className="tba-secondary-btn" onClick={onShare}>
          <CopyIcon size={16} /> Share result
        </button>
      </div>
    </div>
  );
}
