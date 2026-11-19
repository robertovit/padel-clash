import type { CardDefinition } from "@/types/game";
import { arcPoints, v, type Vec3 } from "@/features/court/projection";
import { baseId } from "@/data/cards/upgrades";

/**
 * How a home card looks as a stroke on court – presentation data only. A card
 * listed here is a shot; cards that are not (tactics) have no stroke and the
 * presentation uses the latest card that is one.
 *
 * World metres: the rivals' half is y < 0 (back glass at y = −10), side
 * glass at x = ±5. `side` is the hitter's lateral sign; strokes go cross-court.
 */
export interface Stroke {
  /** Contact height (m): overheads are hit high. */
  contact: number;
  /** Short caption under the card name, e.g. "off the side glass". */
  caption: string;
  path: (from: Vec3, side: number) => Vec3[];
}

const join = (...legs: Vec3[][]) => legs.flatMap((leg, i) => (i === 0 ? leg : leg.slice(1)));

const STROKES: Record<string, Stroke> = {
  bandeja: {
    contact: 2.4,
    caption: "sliced deep, dies off the glass",
    path: (f, s) => join(arcPoints(f, v(-s * 3.2, -9.3, 0.9), 0.5, 12), arcPoints(v(-s * 3.2, -9.3, 0.9), v(-s * 2.6, -8.1, 0.1), 0.2, 5)),
  },
  vibora: {
    contact: 2.5,
    caption: "side-spin into the side glass",
    path: (f, s) => join(arcPoints(f, v(-s * 4.9, -8.2, 0.8), 0.35, 12), arcPoints(v(-s * 4.9, -8.2, 0.8), v(-s * 3.4, -9.6, 0.1), 0.15, 5)),
  },
  porTres: {
    contact: 2.9,
    caption: "smashed out over the back wall",
    path: (f, s) => join(arcPoints(f, v(-s * 0.6, -6.2, 0), 0, 9), arcPoints(v(-s * 0.6, -6.2, 0), v(-s * 0.9, -12.5, 4.6), 2.2, 10)),
  },
  remate: {
    contact: 2.9,
    caption: "flat smash into the back glass",
    path: (f, s) => join(arcPoints(f, v(-s * 1.4, -5.2, 0), 0, 9), arcPoints(v(-s * 1.4, -5.2, 0), v(-s * 1.8, -10, 1.6), 0.6, 6)),
  },
  poach: {
    contact: 1.2,
    caption: "cut off at the net, down the middle",
    path: (f) => join(arcPoints(f, v(0, -4.6, 0), 0.15, 8), arcPoints(v(0, -4.6, 0), v(0.3, -7.6, 0.3), 0.5, 5)),
  },
  globo: {
    contact: 0.8,
    caption: "lobbed over the net players",
    path: (f, s) => join(arcPoints(f, v(-s * 2.2, -9.2, 0), 5, 16), arcPoints(v(-s * 2.2, -9.2, 0), v(-s * 2.4, -10, 1), 0.6, 4)),
  },
  chiquita: {
    contact: 0.8,
    caption: "soft and low at their feet",
    path: (f, s) => join(arcPoints(f, v(-s * 1.6, -2.4, 0), 0.55, 10), arcPoints(v(-s * 1.6, -2.4, 0), v(-s * 1.8, -3.4, 0), 0.15, 4)),
  },
  dejada: {
    contact: 1.0,
    caption: "dropped short over the net",
    path: (f, s) => join(arcPoints(f, v(-s * 1.4, -1.5, 0), 0.9, 10), arcPoints(v(-s * 1.4, -1.5, 0), v(-s * 1.5, -2.1, 0), 0.12, 4)),
  },
  rulo: {
    contact: 1.0,
    caption: "heavy topspin, kicks high",
    path: (f, s) => join(arcPoints(f, v(-s * 2.6, -6.8, 0), 1.2, 10), arcPoints(v(-s * 2.6, -6.8, 0), v(-s * 3, -10, 2.2), 0.8, 6)),
  },
  bajada: {
    contact: 1.6,
    caption: "taken off the glass and driven down",
    path: (f, s) => join(arcPoints(f, v(-s * 2.2, -5.4, 0), 0.4, 10), arcPoints(v(-s * 2.2, -5.4, 0), v(-s * 2.8, -10, 0.9), 0.5, 6)),
  },
  wallRebound: {
    contact: 0.9,
    caption: "out of the corner, high and deep",
    path: (f, s) => arcPoints(f, v(-s * 1.8, -8.8, 0), 3, 14),
  },
  contrapared: {
    contact: 1.0,
    caption: "off your own back glass",
    path: (f, s) => join(arcPoints(f, v(f.x * 0.9, 9.95, 1.8), 0.5, 5), arcPoints(v(f.x * 0.9, 9.95, 1.8), v(-s * 2.4, -8.6, 0), 2.6, 12)),
  },
  bloqueo: {
    contact: 1.0,
    caption: "blocked back, deep",
    path: (f, s) => arcPoints(f, v(-s * 1.2, -7.6, 0), 1.3, 12),
  },
  splitStep: {
    contact: 1.0,
    caption: "read early and returned",
    path: (f, s) => arcPoints(f, v(-s * 1.8, -7.8, 0), 1.1, 12),
  },
  transicion: {
    contact: 1.1,
    caption: "half-volley from mid court",
    path: (f, s) => arcPoints(f, v(-s * 2, -7.4, 0), 1, 12),
  },
};

/** A plain return when no committed card is a stroke. */
export const PLAIN_RETURN: Stroke = {
  contact: 1.1,
  caption: "kept in play",
  path: (f, s) => arcPoints(f, v(-s * 1.6, -8, 0), 1.5, 12),
};

export const strokeOf = (def: CardDefinition): Stroke | null => STROKES[baseId(def.id)] ?? null;

/** The stroke that finishes the rally: the latest committed card that is a shot. */
export function finishingStroke(played: readonly CardDefinition[]): { def: CardDefinition | null; stroke: Stroke } {
  for (let i = played.length - 1; i >= 0; i--) {
    const def = played[i]!;
    const stroke = strokeOf(def);
    if (stroke) return { def, stroke };
  }
  return { def: null, stroke: PLAIN_RETURN };
}
