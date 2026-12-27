'use client';

export function CosmicBackdrop() {
  return (
    <div className="tba-backdrop" aria-hidden="true">
      <div className="tba-nebula tba-nebula-one" />
      <div className="tba-nebula tba-nebula-two" />
      <div className="tba-grid-floor" />
      <div className="tba-horizon" />
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={`s-${i}`}
          className="tba-star"
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 19) % 70}%`,
            width: i % 5 === 0 ? 2 : 1,
            height: i % 5 === 0 ? 2 : 1,
            opacity: 0.25 + (i % 4) * 0.12,
          }}
        />
      ))}
      {['✦', '✧', '◆', '◇'].map((shard, i) =>
        Array.from({ length: 6 }, (_, j) => (
          <span
            key={`sh-${i}-${j}`}
            className="tba-shard"
            style={{
              left: `${(j * 17 + i * 23) % 95}%`,
              top: `${10 + ((j * 13 + i * 29) % 70)}%`,
              opacity: 0.18 + (j % 3) * 0.08,
            }}
          >
            {shard}
          </span>
        )),
      )}
    </div>
  );
}
