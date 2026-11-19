import type { ReactNode } from "react";
import type { CardType } from "@/types/game";
import { CARD_TYPE_STYLE } from "./cardStyle";
import { baseId } from "@/data/cards/upgrades";

/**
 * Poster-style card art: flat, bold court geometry per card – stripes, arcs,
 * wedges and the ball's trajectory – in the spirit of sports posters, not
 * illustration. viewBox 100×70. `.ed-move` groups drift on hover (kinetic poster).
 */
const INK = "var(--ed-ink)";
const PAPER = "var(--ed-paper)";
const BALL = "var(--ed-ball)";
const RED = "var(--ed-red)";
const BLUE = "var(--ed-blue)";
const GREEN = "var(--ed-green)";

const ball = (cx: number, cy: number, r = 6) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={BALL} stroke={INK} strokeWidth="1.6" />
    <path d={`M${cx - r * 0.8} ${cy - r * 0.35} Q${cx} ${cy + r * 0.5} ${cx + r * 0.8} ${cy - r * 0.35}`} stroke={INK} strokeWidth="1" fill="none" />
  </g>
);

const stripes = (count: number, color: string, angle: number, gap = 9, width = 4) => (
  <g transform={`rotate(${angle} 50 35)`}>
    {Array.from({ length: count }, (_, i) => (
      <rect key={i} x={-40 + i * gap} y={-40} width={width} height={150} fill={color} />
    ))}
  </g>
);

const ART: Record<string, { bg: string; body: ReactNode }> = {
  bandeja: {
    bg: RED,
    body: (
      <>
        <path d="M0 0 L100 0 L100 22 L0 70 Z" fill={INK} />
        <g className="ed-move">
          <path d="M8 8 Q46 2 70 44" stroke={PAPER} strokeWidth="5" fill="none" strokeLinecap="round" />
          {ball(72, 47)}
        </g>
        <path d="M0 62 L100 62" stroke={PAPER} strokeWidth="1.2" />
      </>
    ),
  },
  vibora: {
    bg: RED,
    body: (
      <>
        {stripes(16, INK, 28, 10, 3)}
        <g className="ed-move">
          <path d="M6 20 Q30 -4 46 26 Q58 50 92 40" stroke={PAPER} strokeWidth="7" fill="none" strokeLinecap="round" />
          {ball(90, 40)}
        </g>
      </>
    ),
  },
  porTres: {
    bg: INK,
    body: (
      <>
        <g className="ed-move">
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${18 + i * 20} -4 L${40 + i * 20} 74 L${50 + i * 20} 74 L${28 + i * 20} -4 Z`} fill={RED} />
          ))}
        </g>
        {ball(86, 14, 7)}
      </>
    ),
  },
  poach: {
    bg: PAPER,
    body: (
      <>
        <rect x="0" y="0" width="46" height="70" fill={RED} />
        <path d="M50 0 L50 70" stroke={INK} strokeWidth="1.5" strokeDasharray="3 3" />
        <g className="ed-move">
          <path d="M6 38 L82 38" stroke={INK} strokeWidth="8" />
          <path d="M76 24 L96 38 L76 52 Z" fill={INK} />
          {ball(50, 38, 6.5)}
        </g>
      </>
    ),
  },
  globo: {
    bg: BLUE,
    body: (
      <>
        <path d="M0 58 L100 58" stroke={PAPER} strokeWidth="1.5" />
        <g className="ed-move">
          <path d="M10 62 Q50 -30 90 62" stroke={PAPER} strokeWidth="6" fill="none" strokeDasharray="10 6" />
          {ball(50, 15, 7)}
        </g>
      </>
    ),
  },
  chiquita: {
    bg: INK,
    body: (
      <>
        <rect x="0" y="50" width="100" height="20" fill={RED} />
        <g className="ed-move">
          <path d="M10 46 Q40 26 58 48" stroke={BALL} strokeWidth="4" fill="none" strokeLinecap="round" />
          {ball(60, 47, 5)}
        </g>
        <path d="M66 30 L94 30 M66 36 L88 36" stroke={PAPER} strokeWidth="2" />
      </>
    ),
  },
  wallRebound: {
    bg: GREEN,
    body: (
      <>
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={70 + i * 5} y="0" width="2.5" height="70" fill={i % 2 ? PAPER : INK} />
          ))}
        </g>
        <g className="ed-move">
          <path d="M6 64 L68 18 L36 56" stroke={INK} strokeWidth="5" fill="none" strokeLinejoin="round" />
          {ball(36, 56)}
        </g>
      </>
    ),
  },
  splitStep: {
    bg: GREEN,
    body: (
      <>
        {stripes(12, "rgb(0 0 0 / 0.14)", 0, 10, 5)}
        <g className="ed-move">
          <ellipse cx="38" cy="46" rx="8" ry="14" fill={INK} />
          <ellipse cx="62" cy="46" rx="8" ry="14" fill={INK} />
          <path d="M38 24 L38 8 M30 15 L38 6 L46 15 M62 24 L62 8 M54 15 L62 6 L70 15" stroke={PAPER} strokeWidth="3.5" fill="none" />
        </g>
      </>
    ),
  },
  callIt: {
    bg: INK,
    body: (
      <>
        <circle cx="70" cy="35" r="30" fill={RED} />
        <g className="ed-move">
          <text x="34" y="60" fontFamily="Anton, sans-serif" fontSize="62" fill={BALL}>
            ¡!
          </text>
        </g>
      </>
    ),
  },
  secondWind: {
    bg: PAPER,
    body: (
      <>
        <circle cx="74" cy="22" r="16" fill={RED} />
        <g className="ed-move">
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M-4 ${34 + i * 12} Q20 ${24 + i * 12} 44 ${34 + i * 12} T92 ${34 + i * 12} T140 ${34 + i * 12}`} stroke={INK} strokeWidth="4.5" fill="none" />
          ))}
        </g>
      </>
    ),
  },
  bloqueo: {
    bg: GREEN,
    body: (
      <>
        {stripes(12, "rgb(0 0 0 / 0.12)", 90, 8, 3)}
        <rect x="56" y="6" width="12" height="58" fill={INK} />
        <g className="ed-move">
          <path d="M4 34 L48 34" stroke={PAPER} strokeWidth="3" strokeDasharray="6 4" />
          <path d="M44 22 L50 28 M44 46 L50 40" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
          {ball(50, 34, 6.5)}
        </g>
      </>
    ),
  },
  bajada: {
    bg: RED,
    body: (
      <>
        <g>
          {Array.from({ length: 5 }, (_, i) => (
            <rect key={i} x={i * 5} y="0" width="2.5" height="70" fill={i % 2 ? PAPER : INK} />
          ))}
        </g>
        <g className="ed-move">
          <path d="M96 8 L26 26 L84 66" stroke={INK} strokeWidth="5" fill="none" strokeLinejoin="round" />
          <path d="M70 52 L84 66 L66 64" stroke={INK} strokeWidth="5" fill="none" strokeLinejoin="round" />
          {ball(26, 26)}
        </g>
      </>
    ),
  },
  contrapared: {
    bg: GREEN,
    body: (
      <>
        <g>
          {Array.from({ length: 5 }, (_, i) => (
            <rect key={i} x={76 + i * 5} y="0" width="2.5" height="70" fill={i % 2 ? PAPER : INK} />
          ))}
        </g>
        <g className="ed-move">
          <path d="M14 62 L74 44" stroke={INK} strokeWidth="4.5" />
          <path d="M74 44 Q40 -24 6 34" stroke={PAPER} strokeWidth="4" fill="none" strokeDasharray="8 5" />
          {ball(40, 6, 6)}
        </g>
      </>
    ),
  },
  remate: {
    bg: PAPER,
    body: (
      <>
        <rect x="0" y="0" width="100" height="16" fill={INK} />
        <rect x="0" y="50" width="100" height="20" fill={RED} />
        <g className="ed-move">
          <path d="M8 66 L78 14" stroke={INK} strokeWidth="9" />
          {ball(80, 12, 7)}
        </g>
      </>
    ),
  },
  dejada: {
    bg: RED,
    body: (
      <>
        <path d="M58 0 L58 70" stroke={INK} strokeWidth="2" strokeDasharray="4 3" />
        <rect x="0" y="60" width="100" height="10" fill={INK} />
        <g className="ed-move">
          <path d="M6 36 Q48 6 66 56" stroke={PAPER} strokeWidth="5" fill="none" strokeLinecap="round" />
          {ball(67, 56, 5.5)}
          <path d="M76 56 Q80 50 84 56 M88 57 Q90 54 92 57" stroke={PAPER} strokeWidth="1.8" fill="none" />
        </g>
      </>
    ),
  },
  transicion: {
    bg: BLUE,
    body: (
      <>
        <rect x="0" y="4" width="100" height="16" fill="rgb(255 255 255 / 0.14)" />
        <rect x="0" y="27" width="100" height="16" fill={BALL} />
        <rect x="0" y="50" width="100" height="16" fill="rgb(255 255 255 / 0.14)" />
        <g className="ed-move">
          <path d="M18 62 L18 40 M10 46 L18 36 L26 46" stroke={INK} strokeWidth="4" fill="none" strokeLinejoin="round" />
          <path d="M82 8 L82 30 M74 24 L82 34 L90 24" stroke={INK} strokeWidth="4" fill="none" strokeLinejoin="round" />
          {ball(50, 35, 6.5)}
        </g>
      </>
    ),
  },
  timeout: {
    bg: INK,
    body: (
      <>
        <circle cx="50" cy="36" r="26" fill="none" stroke={PAPER} strokeWidth="4" />
        <path d="M50 36 L50 10 A26 26 0 0 1 76 36 Z" fill={BALL} />
        <path d="M50 36 L76 36 A26 26 0 0 1 50 62 Z" fill={BALL} opacity="0.55" />
        <g className="ed-move">
          <path d="M50 36 L50 16" stroke={RED} strokeWidth="4" strokeLinecap="round" />
          <rect x="45" y="2" width="10" height="5" fill={PAPER} />
        </g>
      </>
    ),
  },
  respiro: {
    bg: PAPER,
    body: (
      <>
        <path d="M0 70 L0 44 A50 50 0 0 1 100 44 L100 70 Z" fill={GREEN} />
        <g className="ed-move">
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${20 + i * 8} ${20 + i * 10} L${80 - i * 8} ${20 + i * 10}`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
          ))}
        </g>
      </>
    ),
  },
  lectura: {
    bg: INK,
    body: (
      <>
        <path d="M6 35 Q50 -6 94 35 Q50 76 6 35 Z" fill={PAPER} />
        <g className="ed-move">
          <circle cx="50" cy="35" r="14" fill={BLUE} />
          {ball(50, 35, 7)}
        </g>
      </>
    ),
  },
  rulo: {
    bg: INK,
    body: (
      <>
        <rect x="0" y="54" width="100" height="16" fill={RED} />
        <g className="ed-move">
          <path d="M4 50 C16 8 40 8 36 32 C32 56 58 56 60 30 C62 6 88 12 92 44" stroke={RED} strokeWidth="5" fill="none" strokeLinecap="round" />
          {ball(92, 46, 6.5)}
        </g>
      </>
    ),
  },
};

const FALLBACK: Record<CardType, ReactNode> = {
  attack: <path d="M20 -4 L60 74 L74 74 L34 -4 Z" fill={INK} />,
  defense: <path d="M10 70 Q50 -10 90 70" stroke={INK} strokeWidth="7" fill="none" />,
  position: <path d="M10 60 Q50 -20 90 40" stroke={PAPER} strokeWidth="6" fill="none" strokeDasharray="9 6" />,
  tactic: <circle cx="50" cy="35" r="18" fill={BALL} />,
};

export function CardArt({ cardId, type }: { cardId: string; type: CardType }) {
  // Trained cards ("bandeja+") share their library card's diagram.
  const art = ART[baseId(cardId)];
  return (
    <svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
      <rect width="100" height="70" fill={art?.bg ?? CARD_TYPE_STYLE[type].color} />
      {art?.body ?? FALLBACK[type]}
    </svg>
  );
}
