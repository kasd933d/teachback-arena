'use client';

export function UnderstandingMeter({ value }: { value: number }) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  const onSegments = Math.round((clamped / 100) * 24);
  return (
    <div className="tba-meter">
      <div className="tba-meter-top">
        <span className="tba-kicker">Understanding</span>
        <span className="tba-meter-value tba-mono-num">{clamped}</span>
      </div>
      <div
        className="tba-meter-track"
        role="progressbar"
        aria-label="Understanding"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={`${clamped} out of 100`}
      >
        <div className="tba-meter-fill" style={{ width: `${clamped}%` }} />
      </div>
      <div className="tba-meter-segments" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className={`tba-seg${i < onSegments ? ' is-on' : ''}`} />
        ))}
      </div>
    </div>
  );
}
