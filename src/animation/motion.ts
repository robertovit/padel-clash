import type { Transition, Variants } from "framer-motion";

/** Shared motion presets so the whole UI moves with one rhythm. */

export const snappy: Transition = { type: "spring", stiffness: 520, damping: 32, mass: 0.8 };
export const soft: Transition = { type: "spring", stiffness: 260, damping: 28 };
export const quick: Transition = { duration: 0.18, ease: [0.22, 1, 0.36, 1] };

export const shake = {
  x: [0, -8, 8, -6, 6, -3, 0],
  transition: { duration: 0.4 },
};

export const popIn: Variants = {
  initial: { opacity: 0, scale: 0.6, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: snappy },
  exit: { opacity: 0, scale: 0.8, transition: quick },
};

export const fadeUp: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: soft },
  exit: { opacity: 0, y: -10, transition: quick },
};

/**
 * Rally replay timeline (seconds). The ball flies the rival shot, then the
 * answer or the miss; the result lands at `impact` and the next rally is
 * dealt at `total`.
 */
export const REPLAY = {
  shot: 0.55,
  answer: 0.45,
  impact: 1.0,
  total: 1.55,
} as const;

export type ReplayTimeline = { readonly [K in keyof typeof REPLAY]: number };

/** Timeline for the replay speed setting: "fast" plays the whole rally in half the time. */
export function replayTimeline(speed: "normal" | "fast"): ReplayTimeline {
  const k = speed === "fast" ? 0.5 : 1;
  return { shot: REPLAY.shot * k, answer: REPLAY.answer * k, impact: REPLAY.impact * k, total: REPLAY.total * k };
}
