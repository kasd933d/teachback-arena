'use client';

import { motion, useReducedMotion } from 'motion/react';

export interface ArenaLayoutProps {
  hud: React.ReactNode;
  zorbStage: React.ReactNode;
  bubble: React.ReactNode;
  challenge: React.ReactNode;
  main: React.ReactNode;
  roundKey: string;
}

export function ArenaLayout({ hud, zorbStage, bubble, challenge, main, roundKey }: ArenaLayoutProps) {
  const reduce = useReducedMotion();
  return (
    <section className="tba-shell" aria-label="Battle arena">
      {hud}
      <div className="tba-arena-grid">
        <aside className="tba-area-intel">
          <div className="tba-side-panel tba-zorb-box">
            <div className="tba-center-zorb-stage">{zorbStage}</div>
            {bubble}
          </div>
        </aside>
        <main className="tba-area-stage">
          <motion.div
            key={roundKey}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="tba-stage-stack"
          >
            {challenge}
            {main}
          </motion.div>
        </main>
        <aside className="tba-area-coach" aria-hidden="true" />
      </div>
    </section>
  );
}
