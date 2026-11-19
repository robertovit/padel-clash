/**
 * Editorial "juice" helpers: a short screen jolt for the moments that matter
 * (card landing, a rival switch, the point). Off with prefers-reduced-motion.
 */
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Jolt = "tap" | "hit" | "slam";

const JOLTS: Record<Jolt, { px: number; ms: number }> = {
  tap: { px: 2, ms: 140 },
  hit: { px: 4, ms: 200 },
  slam: { px: 7, ms: 260 },
};

/** Shake the match screen (Web Animations; never touches layout or game state). */
export function jolt(kind: Jolt) {
  if (reduced()) return;
  const el = document.querySelector<HTMLElement>(".match-layout");
  if (!el?.animate) return;
  const { px, ms } = JOLTS[kind];
  el.animate(
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${-px}px, ${px * 0.5}px)` },
      { transform: `translate(${px * 0.8}px, ${-px * 0.4}px)` },
      { transform: `translate(${-px * 0.4}px, ${px * 0.2}px)` },
      { transform: "translate(0, 0)" },
    ],
    { duration: ms, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" },
  );
}

/** Stamp motion: slams in oversized, overshoots small, settles – then holds. */
export const stampIn = (rotate: number, delay = 0) => ({
  initial: { opacity: 0, scale: 2.1, rotate: rotate - 10 },
  animate: {
    opacity: [0, 1, 1],
    scale: [2.1, 0.9, 1],
    rotate,
    transition: { duration: 0.26, times: [0, 0.68, 1], ease: [0.2, 0.8, 0.3, 1] as const, delay },
  },
});
