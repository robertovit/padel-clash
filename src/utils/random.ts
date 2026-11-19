/**
 * Small seeded RNG (mulberry32). The engine threads the state through
 * MatchState so results are reproducible and testable.
 */

export interface Roll<T> {
  value: T;
  state: number;
}

export function nextFloat(state: number): Roll<number> {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: next };
}

/** Integer in [min, max] inclusive. */
export function nextInt(state: number, min: number, max: number): Roll<number> {
  const roll = nextFloat(state);
  return { value: min + Math.floor(roll.value * (max - min + 1)), state: roll.state };
}

export function pickWeighted<T>(
  state: number,
  items: readonly T[],
  weight: (item: T) => number,
): Roll<T> {
  if (items.length === 0) throw new Error("pickWeighted: empty list");
  const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
  const roll = nextFloat(state);
  let cursor = roll.value * total;
  for (const item of items) {
    cursor -= Math.max(0, weight(item));
    if (cursor < 0) return { value: item, state: roll.state };
  }
  return { value: items[items.length - 1] as T, state: roll.state };
}

export function shuffle<T>(state: number, items: readonly T[]): Roll<T[]> {
  const result = [...items];
  let s = state;
  for (let i = result.length - 1; i > 0; i--) {
    const roll = nextInt(s, 0, i);
    s = roll.state;
    const j = roll.value;
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return { value: result, state: s };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
