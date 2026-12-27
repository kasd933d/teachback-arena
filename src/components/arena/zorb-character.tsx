'use client';

import { useId, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { ZorbEmotion } from '@/lib/schemas/evaluation';

export const EMOTION_META: Record<
  ZorbEmotion,
  { label: string; color: string; aura: string; auraSoft: string; accent: string; caption: string }
> = {
  confused: {
    label: 'Confused',
    color: '#00F5D4',
    aura: '#00F5D4',
    auraSoft: '#9B5DE5',
    accent: '#F15BB5',
    caption: 'Antennae scrambled · logic not found',
  },
  skeptical: {
    label: 'Skeptical',
    color: '#C99BFF',
    aura: '#9B5DE5',
    auraSoft: '#F15BB5',
    accent: '#F15BB5',
    caption: 'Side-eye engaged · testing your logic',
  },
  surprised: {
    label: 'Surprised',
    color: '#FF8ED0',
    aura: '#F15BB5',
    auraSoft: '#00F5D4',
    accent: '#00F5D4',
    caption: 'Neurons firing · brain buffering',
  },
  mind_blown: {
    label: 'Mind-blown',
    color: '#4DFFE7',
    aura: '#00F5D4',
    auraSoft: '#F15BB5',
    accent: '#F15BB5',
    caption: 'Concept locked · misconception evaporating',
  },
  defeated: {
    label: 'Defeated',
    color: '#B99AFF',
    aura: '#9B5DE5',
    auraSoft: '#00F5D4',
    accent: '#00F5D4',
    caption: 'White flag raised · myth officially busted',
  },
};

const BODY_PATH = 'M180 68 C246 64 299 108 301 178 C303 248 260 300 180 302 C100 304 57 254 59 178 C61 110 114 70 180 68Z';

const BODY_SPOTS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 + 0.2;
  const rx = 96 + (i % 2) * 9;
  const ry = 86 + ((i + 1) % 2) * 8;
  return {
    x: 180 + Math.cos(angle) * rx,
    y: 188 + Math.sin(angle) * ry,
    r: 4 + (i % 3) * 2.2,
  };
});

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function starPolygon(cx: number, cy: number, spikes: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function antennaPath(sx: number, sy: number, ex: number, ey: number, bend: number): string {
  const cx = (sx + ex) / 2 + bend;
  const cy = Math.min(sy, ey) - 22;
  return `M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`;
}

function orbitPoint(deg: number, rx = 166, ry = 62, tiltDeg = -14) {
  const a = (deg * Math.PI) / 180;
  const t = (tiltDeg * Math.PI) / 180;
  const x0 = Math.cos(a) * rx;
  const y0 = Math.sin(a) * ry;
  return { x: 180 + x0 * Math.cos(t) - y0 * Math.sin(t), y: 188 + x0 * Math.sin(t) + y0 * Math.cos(t) };
}

function handTargets(emotion: ZorbEmotion) {
  switch (emotion) {
    case 'confused':
      return { left: { x: 58, y: 232, r: -48 }, right: { x: 298, y: 122, r: 34 } };
    case 'skeptical':
      return { left: { x: 62, y: 236, r: -20 }, right: { x: 298, y: 236, r: 20 } };
    case 'surprised':
      return { left: { x: 56, y: 118, r: -24 }, right: { x: 304, y: 118, r: 24 } };
    case 'mind_blown':
      return { left: { x: 44, y: 186, r: -62 }, right: { x: 316, y: 186, r: 62 } };
    case 'defeated':
      return { left: { x: 64, y: 242, r: -16 }, right: { x: 294, y: 196, r: 12 } };
  }
}

function QuestionGlyph({ x, y, scale = 1, color }: { x: number; y: number; scale?: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-9 -12 C-9 -25 13 -25 13 -11 C13 -1 -1 -2 -1 8" fill="none" stroke={color} strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="-1" cy="18" r="3.4" fill={color} />
    </g>
  );
}

export interface ZorbCharacterProps {
  emotion: ZorbEmotion;
  /** 0-100. Drives antenna glow: 0.2 + 0.8 * understanding / 100. */
  understanding?: number;
  thinking?: boolean;
  speaking?: boolean;
  className?: string;
}

/** ZORB: inline SVG rig with five faces, antenna glow gauge and motion. */
export function ZorbCharacter({
  emotion,
  understanding = 0,
  thinking = false,
  speaking = false,
  className = '',
}: ZorbCharacterProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReducedMotion();
  const meta = EMOTION_META[emotion];
  const hands = handTargets(emotion);
  const bodyFill = `url(#bodyG-${uid})`;
  const glowFilter = `url(#neon-${uid})`;
  const antennaGlow = 0.2 + 0.8 * (clamp(understanding, 0, 100) / 100);

  const eyeOriginLeft = { transformOrigin: '135px 160px', transformBox: 'view-box' } as CSSProperties;
  const blinkAnim = reduce || emotion === 'surprised' || emotion === 'mind_blown' || emotion === 'defeated'
    ? undefined
    : { scaleY: [1, 1, 0.1, 1, 1] };

  const antData = [
    { sx: 132, sy: 80, ex: 100, ey: 28, bend: -12, r: emotion === 'confused' ? -14 : emotion === 'skeptical' ? -4 : emotion === 'surprised' ? 8 : emotion === 'mind_blown' ? -22 : -26 },
    { sx: 180, sy: 70, ex: 180, ey: 14, bend: 2, r: emotion === 'confused' ? 9 : emotion === 'skeptical' ? 4 : emotion === 'surprised' ? 0 : emotion === 'mind_blown' ? 0 : 12 },
    { sx: 228, sy: 80, ex: 260, ey: 28, bend: 12, r: emotion === 'confused' ? 16 : emotion === 'skeptical' ? 2 : emotion === 'surprised' ? -8 : emotion === 'mind_blown' ? 22 : 26 },
  ];

  // Emotion state animation (PRD section 11). Reduced motion swaps faces with a fade only.
  const stateAnim = reduce
    ? { scale: 1, rotate: 0, y: 0, x: 0 }
    : emotion === 'confused'
      ? { rotate: [-3.5, 3.5, -3.5], y: 0, scale: 1 }
      : emotion === 'skeptical'
        ? { rotate: 1.5, y: 0, scale: 1 }
        : emotion === 'surprised'
          ? { y: [0, -16, 0], scale: [1, 1.03, 1], rotate: 0 }
          : emotion === 'mind_blown'
            ? { scale: [1, 1.15, 1], rotate: 0, y: 0 }
            : emotion === 'defeated'
              ? { rotate: [0, 360, 368], y: 9, scale: 1 }
              : { scale: 1, rotate: 0, y: 0 };
  const stateTransition = reduce
    ? { duration: 0.15 }
    : emotion === 'confused'
      ? { duration: 3, repeat: Infinity, ease: 'easeInOut' as const }
      : emotion === 'surprised'
        ? { type: 'spring' as const, stiffness: 320, damping: 12 }
        : emotion === 'mind_blown'
          ? { duration: 0.9, ease: 'easeOut' as const }
          : emotion === 'defeated'
            ? { duration: 1, ease: 'easeInOut' as const }
            : { type: 'spring' as const, stiffness: 170, damping: 16 };

  return (
    <svg
      className={className}
      viewBox="0 8 360 328"
      role="img"
      aria-label={`ZORB, a floating alien learner, feeling ${meta.label.toLowerCase()}`}
    >
      <defs>
        <radialGradient id={`bodyG-${uid}`} gradientUnits="userSpaceOnUse" cx="132" cy="104" r="224">
          <stop offset="0%" stopColor="#D9FFF6" />
          <stop offset="36%" stopColor="#5EE8D0" />
          <stop offset="72%" stopColor="#24A9AC" />
          <stop offset="100%" stopColor="#35458A" />
        </radialGradient>
        <radialGradient id={`handG-${uid}`} cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#C9FFF2" />
          <stop offset="55%" stopColor="#45D7C5" />
          <stop offset="100%" stopColor="#2B6F97" />
        </radialGradient>
        <radialGradient id={`eyeG-${uid}`} cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D6F8F1" />
        </radialGradient>
        <radialGradient id={`auraG-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={meta.aura} stopOpacity="0.34" />
          <stop offset="58%" stopColor={meta.auraSoft} stopOpacity="0.15" />
          <stop offset="100%" stopColor={meta.auraSoft} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`bulbG-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor={meta.aura} />
          <stop offset="100%" stopColor={meta.accent} />
        </radialGradient>
        <linearGradient id={`ringG-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00F5D4" />
          <stop offset="52%" stopColor="#9B5DE5" />
          <stop offset="100%" stopColor="#F15BB5" />
        </linearGradient>
        <clipPath id={`bodyClip-${uid}`}>
          <path d={BODY_PATH} />
        </clipPath>
        <filter id={`neon-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`glow-${uid}`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Far-field aura and orbital rings */}
      <motion.circle
        cx="180"
        cy="184"
        r="174"
        fill={`url(#auraG-${uid})`}
        animate={reduce ? undefined : { scale: [1, 1.08, 1], opacity: [0.85, 1, 0.85] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '180px 184px' }}
      />

      <g className="tba-orbit-spin" opacity="0.8">
        <ellipse
          cx="180"
          cy="188"
          rx="166"
          ry="62"
          fill="none"
          stroke={`url(#ringG-${uid})`}
          strokeWidth="1.6"
          strokeDasharray="7 10"
          opacity="0.62"
          transform="rotate(-14 180 188)"
        />
        {[15, 135, 255].map((deg, i) => {
          const p = orbitPoint(deg);
          return <circle key={deg} cx={p.x} cy={p.y} r={i === 0 ? 4.5 : 3} fill={i === 0 ? meta.accent : '#00F5D4'} />;
        })}
      </g>

      {/* Thinking: three dots orbit ZORB */}
      {thinking && !reduce && (
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '180px 184px', transformBox: 'view-box' }}
        >
          {[0, 120, 240].map((deg, i) => {
            const a = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={180 + Math.cos(a) * 150}
                cy={184 + Math.sin(a) * 150}
                r="7"
                fill={i === 0 ? '#00F5D4' : i === 1 ? '#F15BB5' : '#9B5DE5'}
                filter={glowFilter}
              />
            );
          })}
        </motion.g>
      )}

      {/* Mood-specific back burst effects */}
      {emotion === 'surprised' && (
        <motion.g
          animate={reduce ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.96, 1.04, 0.96] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          style={{ transformOrigin: '180px 185px' }}
        >
          {Array.from({ length: 18 }, (_, i) => {
            const a = (i / 18) * Math.PI * 2;
            const r1 = i % 2 === 0 ? 146 : 154;
            const r2 = i % 2 === 0 ? 178 : 168;
            return (
              <line
                key={i}
                x1={180 + Math.cos(a) * r1}
                y1={184 + Math.sin(a) * r1}
                x2={180 + Math.cos(a) * r2}
                y2={184 + Math.sin(a) * r2}
                stroke={i % 2 === 0 ? '#F15BB5' : '#00F5D4'}
                strokeWidth={i % 2 === 0 ? 4 : 3}
                strokeLinecap="round"
              />
            );
          })}
        </motion.g>
      )}

      {emotion === 'mind_blown' && (
        <g>
          <ellipse cx="180" cy="26" rx="76" ry="15" fill="none" stroke="#00F5D4" strokeWidth="4" opacity="0.9" filter={glowFilter} transform="rotate(-6 180 26)" />
          <ellipse cx="180" cy="26" rx="54" ry="9" fill="none" stroke="#F15BB5" strokeWidth="2" opacity="0.8" transform="rotate(-6 180 26)" />
          <motion.g
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '180px 184px' }}
          >
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              const r = 148 + (i % 2) * 16;
              return (
                <polygon
                  key={i}
                  points={starPolygon(180 + Math.cos(a) * r, 184 + Math.sin(a) * r, 4, i % 2 === 0 ? 10 : 7, 2.5)}
                  fill={i % 3 === 0 ? '#F15BB5' : '#00F5D4'}
                />
              );
            })}
          </motion.g>
          <path d="M70 54 L56 78 L72 78 L58 104" fill="none" stroke="#00F5D4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" filter={glowFilter} />
          <path d="M292 46 L306 68 L290 72 L306 96" fill="none" stroke="#F15BB5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" filter={glowFilter} />
        </g>
      )}

      {/* Hands (root tucked behind body) */}
      <motion.g
        animate={{ x: hands.left.x, y: hands.left.y, rotate: hands.left.r }}
        transition={{ type: 'spring', stiffness: 210, damping: 18 }}
        initial={false}
      >
        <ellipse cx="0" cy="0" rx="18" ry="21" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="2" />
        <ellipse cx="-14" cy="-14" rx="7" ry="11" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" transform="rotate(-20 -14 -14)" />
        <ellipse cx="0" cy="-20" rx="7" ry="12" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" />
        <ellipse cx="14" cy="-14" rx="7" ry="11" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" transform="rotate(20 14 -14)" />
        <ellipse cx="16" cy="5" rx="8" ry="6" fill={`url(#handG-${uid})`} transform="rotate(-30 16 5)" />
      </motion.g>
      <motion.g
        animate={{ x: hands.right.x, y: hands.right.y, rotate: hands.right.r }}
        transition={{ type: 'spring', stiffness: 210, damping: 18 }}
        initial={false}
      >
        <ellipse cx="0" cy="0" rx="18" ry="21" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="2" />
        <ellipse cx="-14" cy="-14" rx="7" ry="11" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" transform="rotate(-20 -14 -14)" />
        <ellipse cx="0" cy="-20" rx="7" ry="12" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" />
        <ellipse cx="14" cy="-14" rx="7" ry="11" fill={`url(#handG-${uid})`} stroke="#1E5C7E" strokeWidth="1.8" transform="rotate(20 14 -14)" />
        <ellipse cx="-16" cy="5" rx="8" ry="6" fill={`url(#handG-${uid})`} transform="rotate(30 -16 5)" />
      </motion.g>

      {/* Antennae: tips are the second understanding gauge */}
      {antData.map((a, idx) => (
        <motion.g
          key={idx}
          animate={{ rotate: a.r, y: emotion === 'surprised' ? -7 : emotion === 'defeated' ? 6 : 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 13 }}
          initial={false}
          style={{ transformOrigin: `${a.sx}px ${a.sy}px`, transformBox: 'view-box' }}
        >
          <path d={antennaPath(a.sx, a.sy, a.ex, a.ey, a.bend)} fill="none" stroke="#237F92" strokeWidth="9" strokeLinecap="round" />
          <path d={antennaPath(a.sx - 1, a.sy, a.ex - 1, a.ey, a.bend)} fill="none" stroke="#8AF7E5" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={a.ex} cy={a.ey} r="20" fill={meta.aura} opacity={antennaGlow * 0.45} />
          <circle
            cx={a.ex}
            cy={a.ey}
            r="11.5"
            fill={`url(#bulbG-${uid})`}
            stroke="#E8FFFA"
            strokeWidth="1.5"
            opacity={antennaGlow}
            filter={antennaGlow > 0.55 ? glowFilter : undefined}
          />
        </motion.g>
      ))}

      {/* Main orb body: float loop plus emotion posture */}
      <motion.g
        key={emotion}
        animate={reduce ? { rotate: 0, y: emotion === 'defeated' ? 9 : 0, scale: 1 } : undefined}
        style={{ transformOrigin: '180px 200px', transformBox: 'view-box' }}
      >
        <motion.g
          animate={reduce ? undefined : stateAnim}
          transition={stateTransition}
          initial={false}
          style={{ transformOrigin: '180px 200px', transformBox: 'view-box' }}
        >
          <motion.g
            animate={reduce ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d={BODY_PATH} fill={bodyFill} stroke="#9FFCEB" strokeWidth="2.5" />
            <g clipPath={`url(#bodyClip-${uid})`}>
              <ellipse cx="184" cy="296" rx="112" ry="42" fill="#1B2564" opacity="0.38" />
              <ellipse cx="180" cy="252" rx="92" ry="52" fill="#7DF7E3" opacity="0.16" />
              <ellipse cx="132" cy="112" rx="54" ry="26" fill="#FFFFFF" opacity="0.34" transform="rotate(-24 132 112)" />
              <ellipse cx="104" cy="98" rx="15" ry="8" fill="#FFFFFF" opacity="0.55" transform="rotate(-24 104 98)" />
              <path d="M64 166 C72 106 122 74 176 72" fill="none" stroke="#E8FFFA" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
              <path d="M294 154 C298 210 270 268 214 292" fill="none" stroke={meta.accent} strokeWidth="5" strokeLinecap="round" opacity="0.42" />
              {BODY_SPOTS.map((s, i) => (
                <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={i % 2 === 0 ? '#1D828B' : '#9B5DE5'} opacity={i % 2 === 0 ? 0.28 : 0.2} />
              ))}
              {Array.from({ length: 26 }, (_, i) => (
                <line key={i} x1="50" y1={76 + i * 9} x2="310" y2={76 + i * 9} stroke="#E8FFFA" strokeWidth="1" opacity="0.08" />
              ))}
              {(emotion === 'mind_blown' || emotion === 'defeated' || emotion === 'surprised') && (
                <>
                  <ellipse cx="104" cy="202" rx="19" ry="10" fill="#F15BB5" opacity="0.34" />
                  <ellipse cx="256" cy="202" rx="19" ry="10" fill="#F15BB5" opacity="0.34" />
                </>
              )}
            </g>

            {/* Face: faces swap with a short fade */}
            <motion.g
              key={emotion}
              initial={reduce ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              <motion.g animate={blinkAnim} transition={{ duration: 3.6, times: [0, 0.91, 0.94, 0.97, 1], repeat: Infinity }} style={eyeOriginLeft}>
                {emotion === 'confused' && (
                  <>
                    <ellipse cx="135" cy="156" rx="33" ry="37" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <ellipse cx="225" cy="164" rx="28" ry="32" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <circle cx="124" cy="162" r="14" fill="#121B3D" />
                    <circle cx="124" cy="162" r="11" fill="#1E2E66" />
                    <circle cx="236" cy="155" r="11" fill="#121B3D" />
                    <circle cx="120" cy="156" r="5" fill="#FFFFFF" />
                    <circle cx="240" cy="151" r="4" fill="#FFFFFF" />
                    <path d="M103 122 C116 112 144 116 165 126 C160 134 118 130 103 122Z" fill={`url(#bodyG-${uid})`} />
                    <path d="M105 124 Q134 131 164 127" fill="none" stroke="#1D5D75" strokeWidth="2.4" />
                  </>
                )}

                {emotion === 'skeptical' && (
                  <>
                    <ellipse cx="135" cy="160" rx="33" ry="32" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <ellipse cx="225" cy="160" rx="33" ry="32" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <circle cx="144" cy="164" r="13" fill="#121B3D" />
                    <circle cx="234" cy="164" r="13" fill="#121B3D" />
                    <circle cx="139" cy="159" r="4.2" fill="#FFFFFF" />
                    <circle cx="229" cy="159" r="4.2" fill="#FFFFFF" />
                    <path d="M98 122 H172 V158 Q136 147 98 154 Z" fill={`url(#bodyG-${uid})`} />
                    <path d="M188 122 H262 V154 Q226 147 188 158 Z" fill={`url(#bodyG-${uid})`} />
                    <path d="M100 154 Q134 146 168 158" fill="none" stroke="#1D5D75" strokeWidth="2.8" />
                    <path d="M190 158 Q226 146 260 154" fill="none" stroke="#1D5D75" strokeWidth="2.8" />
                  </>
                )}

                {emotion === 'surprised' && (
                  <>
                    <ellipse cx="135" cy="158" rx="35" ry="41" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <ellipse cx="225" cy="158" rx="35" ry="41" fill={`url(#eyeG-${uid})`} stroke="#1C5F79" strokeWidth="2.5" />
                    <circle cx="135" cy="161" r="8.5" fill="#121B3D" />
                    <circle cx="225" cy="161" r="8.5" fill="#121B3D" />
                    <circle cx="132" cy="157" r="3" fill="#FFFFFF" />
                    <circle cx="222" cy="157" r="3" fill="#FFFFFF" />
                  </>
                )}

                {emotion === 'mind_blown' && (
                  <>
                    <ellipse cx="135" cy="158" rx="34" ry="37" fill="#E8FFFA" stroke="#1C5F79" strokeWidth="2.5" />
                    <ellipse cx="225" cy="158" rx="34" ry="37" fill="#E8FFFA" stroke="#1C5F79" strokeWidth="2.5" />
                    <polygon points={starPolygon(135, 159, 5, 22, 10)} fill="#00BFA8" filter={glowFilter} />
                    <polygon points={starPolygon(225, 159, 5, 22, 10)} fill="#00BFA8" filter={glowFilter} />
                    <polygon points={starPolygon(135, 159, 5, 11, 5)} fill="#0F1C3D" />
                    <polygon points={starPolygon(225, 159, 5, 11, 5)} fill="#0F1C3D" />
                    <circle cx="124" cy="144" r="5" fill="#FFFFFF" />
                    <circle cx="214" cy="144" r="5" fill="#FFFFFF" />
                  </>
                )}

                {emotion === 'defeated' && (
                  <>
                    <path d="M104 164 Q135 132 166 164" fill="none" stroke="#142042" strokeWidth="8" strokeLinecap="round" />
                    <path d="M194 164 Q225 132 256 164" fill="none" stroke="#142042" strokeWidth="8" strokeLinecap="round" />
                    <ellipse cx="108" cy="196" rx="15" ry="8" fill="#F15BB5" opacity="0.4" />
                    <ellipse cx="252" cy="196" rx="15" ry="8" fill="#F15BB5" opacity="0.4" />
                  </>
                )}
              </motion.g>
            </motion.g>

            {/* Brows */}
            {emotion === 'confused' && (
              <g fill="none" stroke="#17264D" strokeWidth="7" strokeLinecap="round">
                <path d="M106 111 Q132 92 158 106" />
                <path d="M204 118 Q228 128 250 110" />
              </g>
            )}
            {emotion === 'skeptical' && (
              <g fill="none" stroke="#17264D" strokeWidth="7" strokeLinecap="round">
                <path d="M106 130 L160 138" />
                <path d="M202 138 L254 126" />
              </g>
            )}
            {emotion === 'surprised' && (
              <g fill="none" stroke="#17264D" strokeWidth="7" strokeLinecap="round">
                <path d="M106 101 Q134 82 162 98" />
                <path d="M198 98 Q226 82 254 101" />
              </g>
            )}
            {emotion === 'mind_blown' && (
              <g fill="none" stroke="#17264D" strokeWidth="7" strokeLinecap="round">
                <path d="M108 115 Q134 98 160 112" />
                <path d="M200 112 Q226 98 252 115" />
              </g>
            )}
            {emotion === 'defeated' && (
              <g fill="none" stroke="#17264D" strokeWidth="6" strokeLinecap="round">
                <path d="M108 121 Q134 108 158 120" />
                <path d="M202 120 Q226 108 252 121" />
              </g>
            )}

            {/* Mouth */}
            <motion.g
              animate={speaking && !reduce ? { scaleY: [1, 0.55, 1.18, 0.7, 1] } : { scaleY: 1 }}
              transition={speaking ? { duration: 0.52, repeat: Infinity } : { duration: 0.2 }}
              style={{ transformOrigin: '180px 228px', transformBox: 'view-box' }}
            >
              {emotion === 'confused' && (
                <g>
                  <path d="M150 224 Q164 210 179 224 T208 222" fill="none" stroke="#142042" strokeWidth="6.5" strokeLinecap="round" />
                  <circle cx="210" cy="222" r="5" fill="#F15BB5" opacity="0.5" />
                </g>
              )}
              {emotion === 'skeptical' && (
                <g>
                  <path d="M152 226 Q180 217 209 230" fill="none" stroke="#142042" strokeWidth="6.5" strokeLinecap="round" />
                  <path d="M209 230 Q213 224 209 220" fill="none" stroke="#142042" strokeWidth="4" strokeLinecap="round" />
                </g>
              )}
              {emotion === 'surprised' && (
                <g>
                  <ellipse cx="180" cy="230" rx="17" ry="23" fill="#171334" stroke="#142042" strokeWidth="3" />
                  <ellipse cx="180" cy="241" rx="10" ry="8" fill="#F15BB5" />
                  <ellipse cx="180" cy="214" rx="9" ry="4" fill="#FFFFFF" opacity="0.85" />
                </g>
              )}
              {emotion === 'mind_blown' && (
                <g>
                  <path d="M139 214 Q180 206 221 214 C222 256 138 256 139 214Z" fill="#171334" stroke="#142042" strokeWidth="3" />
                  <path d="M145 215 Q180 211 215 215 L213 224 Q180 220 147 224Z" fill="#F4F8FF" />
                  <ellipse cx="180" cy="245" rx="20" ry="10" fill="#F15BB5" />
                </g>
              )}
              {emotion === 'defeated' && (
                <g>
                  <path d="M146 218 Q180 244 214 218 C210 248 150 248 146 218Z" fill="#171334" stroke="#142042" strokeWidth="3" />
                  <ellipse cx="180" cy="238" rx="13" ry="6" fill="#F15BB5" />
                </g>
              )}
            </motion.g>

            {/* Skeptical folded arms across belly */}
            {emotion === 'skeptical' && (
              <g>
                <path d="M94 240 C126 268 178 266 226 238" fill="none" stroke="#1C5F79" strokeWidth="28" strokeLinecap="round" />
                <path d="M94 240 C126 268 178 266 226 238" fill="none" stroke="#38C9B8" strokeWidth="21" strokeLinecap="round" />
                <path d="M266 240 C234 268 182 266 134 238" fill="none" stroke="#1C5F79" strokeWidth="28" strokeLinecap="round" />
                <path d="M266 240 C234 268 182 266 134 238" fill="none" stroke="#50DECB" strokeWidth="21" strokeLinecap="round" />
                <circle cx="128" cy="241" r="12" fill="#8CF7E4" stroke="#1C5F79" strokeWidth="2" />
                <circle cx="232" cy="241" r="12" fill="#8CF7E4" stroke="#1C5F79" strokeWidth="2" />
              </g>
            )}

            {/* Forehead holo emblem */}
            <g opacity="0.7">
              <polygon points={starPolygon(180, 92, 4, 10, 3.5)} fill={meta.accent} />
              <circle cx="180" cy="92" r="14" fill="none" stroke={meta.accent} strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
            </g>
          </motion.g>
        </motion.g>
      </motion.g>

      {/* Surrender flag: only on defeat */}
      {emotion === 'defeated' && (
        <motion.g
          key="flag"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <line x1="294" y1="202" x2="294" y2="58" stroke="#F4F8FF" strokeWidth="5" strokeLinecap="round" />
          <motion.g
            animate={reduce ? undefined : { scaleX: [1, 0.93, 1], skewY: [0, 4, 0] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            style={{ transformOrigin: '294px 80px', transformBox: 'view-box' }}
          >
            <path
              d="M294 60 C274 52 254 66 232 58 L232 100 C254 108 274 94 294 102 Z"
              fill="#F4F8FF"
              stroke="#00F5D4"
              strokeWidth="2"
            />
          </motion.g>
          <circle cx="263" cy="80" r="9" fill="none" stroke="#F15BB5" strokeWidth="3" />
          <line x1="263" y1="69" x2="263" y2="91" stroke="#F15BB5" strokeWidth="2.4" />
          <circle cx="294" cy="57" r="5" fill="#F15BB5" />
        </motion.g>
      )}

      {/* Floating mood glyphs */}
      {emotion === 'confused' && (
        <g filter={`url(#glow-${uid})`}>
          <motion.g animate={reduce ? undefined : { y: [0, -7, 0], rotate: [-8, 4, -8] }} transition={{ duration: 3, repeat: Infinity }}>
            <QuestionGlyph x={38} y={86} scale={1.05} color="#F15BB5" />
          </motion.g>
          <motion.g animate={reduce ? undefined : { y: [0, -9, 0], rotate: [10, -4, 10] }} transition={{ duration: 3.4, repeat: Infinity }}>
            <QuestionGlyph x={324} y={70} scale={0.9} color="#00F5D4" />
          </motion.g>
          <motion.g animate={reduce ? undefined : { y: [0, -5, 0] }} transition={{ duration: 2.6, repeat: Infinity }}>
            <QuestionGlyph x={334} y={132} scale={0.62} color="#C99BFF" />
          </motion.g>
          <path d="M120 44 C130 30 144 52 156 38 C168 24 182 50 196 36" fill="none" stroke="#00F5D4" strokeWidth="2.5" strokeDasharray="4 5" opacity="0.75" />
        </g>
      )}

      {emotion === 'skeptical' && (
        <g>
          <motion.g
            animate={reduce ? undefined : { y: [-30, 32, -30], opacity: [0.2, 0.85, 0.2] }}
            transition={{ duration: 2.8, repeat: Infinity }}
          >
            <line x1="92" x2="268" y1="160" y2="160" stroke="#F15BB5" strokeWidth="2.5" filter={`url(#glow-${uid})`} />
          </motion.g>
          <path d="M54 102 L54 86 L70 86 M290 86 L306 86 L306 102 M54 272 L54 288 L70 288 M290 288 L306 288 L306 272" fill="none" stroke="#9B5DE5" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {emotion === 'defeated' && (
        <motion.g
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '180px 190px' }}
        >
          {[0, 120, 240].map((deg, i) => {
            const a = (deg * Math.PI) / 180;
            const cx = 180 + Math.cos(a) * 150;
            const cy = 190 + Math.sin(a) * 128;
            return <polygon key={i} points={starPolygon(cx, cy, 5, 13, 6)} fill={i === 1 ? '#00F5D4' : '#F15BB5'} filter={`url(#glow-${uid})`} />;
          })}
        </motion.g>
      )}

      {/* Front orbital arc: depth pass over the lower body */}
      <path
        d="M20 212 C70 282 282 284 340 198"
        fill="none"
        stroke={`url(#ringG-${uid})`}
        strokeWidth="2.4"
        opacity="0.78"
        strokeLinecap="round"
      />
      <circle cx="318" cy="218" r="5.5" fill="#00F5D4" filter={glowFilter} />
      <circle cx="46" cy="232" r="4.5" fill="#F15BB5" filter={glowFilter} />
    </svg>
  );
}
