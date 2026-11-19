import type { MatchState } from "@/types/game";
import { canPlayCard, carriedEnergy, playCard, previewRally, tacticalOutlook, type Coverage, type Likelihood } from "@/game";
import { nextFloat } from "@/utils/random";
import type { Evaluation, RallyModel } from "./models";

/**
 * Player strategy profiles for simulation. A strategy only decides which cards
 * to play in the planning phase; the rally model and the production engine do
 * everything else. All profiles are deterministic for a given match seed.
 */
export interface Strategy {
  id: string;
  label: string;
  description: string;
  /** Called once per match; returns the per-rally decision function. */
  create: (matchSeed: number, model: RallyModel) => (state: MatchState) => MatchState;
}

/**
 * Value of one energy carried into the next rally, in win-chance points. Search
 * profiles add it so they don't burn energy for tiny gains (without it, the
 * one-rally search under uncertainty overspends and loses to simpler play).
 * The same value is used for every search profile so comparisons stay fair.
 */
export const BANK_VALUE = 0.08;
/** Energy this state hands to the next rally: what banks, minus what fatigue will cost. */
export const nextRallyEnergy = (s: MatchState) => carriedEnergy(s.energy) - s.fatigue.home;
const withBank = (value: (s: MatchState) => number) => (s: MatchState) => value(s) + BANK_VALUE * nextRallyEnergy(s);

type Score = [number, number];
const score = (e: Evaluation): Score => [e.chance, e.margin];
const isBetter = (a: Score, b: Score) => a[0] > b[0] + 1e-9 || (Math.abs(a[0] - b[0]) < 1e-9 && a[1] > b[1]);

/**
 * One card at a time: play the card with the best immediate benefit while it improves the forecast.
 * `stop` (hint-following experiments) ends the plan early when it returns true for the current state.
 */
export function greedyPlay(state: MatchState, evaluate: RallyModel["evaluate"], stop?: (s: MatchState) => boolean): MatchState {
  let m = state;
  for (;;) {
    if (stop?.(m)) return m;
    const current = score(evaluate(m));
    let best: { state: MatchState; score: Score } | null = null;
    for (const card of m.deck.hand) {
      if (!canPlayCard(m, card.uid).ok) continue;
      const next = playCard(m, card.uid);
      const s = score(evaluate(next));
      if (!best || isBetter(s, best.score)) best = { state: next, score: s };
    }
    if (!best || !isBetter(best.score, current)) return m;
    m = best.state;
  }
}

/**
 * Exhaustive search over card sequences: highest value, then most energy left,
 * then fewest cards. Same rules as the production `searchBestPlay`, but the
 * value comes from a pluggable evaluation (so it works for any rally model).
 */
export function searchBest(state: MatchState, value: (s: MatchState) => number, maxDepth = 6): MatchState {
  let best = { state, value: value(state), cards: 0 };
  const visit = (s: MatchState, depth: number) => {
    if (depth > 0) {
      const v = value(s);
      const better =
        v > best.value + 1e-9 ||
        (Math.abs(v - best.value) < 1e-9 &&
          (nextRallyEnergy(s) > nextRallyEnergy(best.state) || (nextRallyEnergy(s) === nextRallyEnergy(best.state) && depth < best.cards)));
      if (better) best = { state: s, value: v, cards: depth };
    }
    if (depth >= maxDepth) return;
    const tried = new Set<string>();
    for (const card of s.deck.hand) {
      if (tried.has(card.def.id) || !canPlayCard(s, card.uid).ok) continue;
      tried.add(card.def.id);
      visit(playCard(s, card.uid), depth + 1);
    }
  };
  visit(state, 0);
  return best.state;
}

export const RANDOM: Strategy = {
  id: "random",
  label: "Random",
  description: "Repeatedly picks uniformly between stopping and each affordable card.",
  create: (matchSeed) => {
    let rng = (matchSeed * 2654435761) >>> 0;
    return (state) => {
      let m = state;
      for (;;) {
        const playable = m.deck.hand.filter((c) => canPlayCard(m, c.uid).ok);
        const roll = nextFloat(rng);
        rng = roll.state;
        const pick = Math.floor(roll.value * (playable.length + 1));
        const card = playable[pick];
        if (!card) return m; // index == length means "stop"
        m = playCard(m, card.uid);
      }
    };
  },
};

export const GREEDY: Strategy = {
  id: "greedy",
  label: "Greedy",
  description:
    "Plays one card at a time, always the one with the best immediate forecast (win chance, then margin); stops when no card improves it. Never saves on purpose.",
  create: (_seed, model) => (state) => greedyPlay(state, model.evaluate),
};

export function saver(threshold = 0.35): Strategy {
  return {
    id: "saver",
    label: `Saver (<${Math.round(threshold * 100)} %)`,
    description: `Plans like Greedy, but on a normal point plays nothing if the plan ends below ${Math.round(threshold * 100)} % win chance, banking the energy. Always plays big points.`,
    create: (_seed, model) => (state) => {
      const plan = greedyPlay(state, model.evaluate);
      if (state.rally.stakes.level !== "normal") return plan;
      return model.evaluate(plan).chance < threshold ? state : plan;
    },
  };
}

export const OPTIMAL: Strategy = {
  id: "optimal",
  label: "Optimal (benchmark)",
  description:
    "UPPER BOUND, not a human model: exhaustive search over every card sequence this rally (max expected win chance + bank value). Knows exact probabilities, including the rival's response odds, and sees what draw effects will draw.",
  create: (_seed, model) => (state) => searchBest(state, withBank((s) => model.evaluate(s).chance)),
};

/**
 * Does not read the rival: exhaustive search with exact odds against the
 * *shown plan only*, as if the rivals never responded. Shows what pure
 * calculation without reading the opponent is worth.
 */
export const PLAN_SOLVER: Strategy = {
  id: "plan-solver",
  label: "Solver vs shown plan",
  description: "Does not read the rival: exhaustive search with exact odds, but assumes the rivals always play the shown plan.",
  create: () => (state) => searchBest(state, withBank((s) => previewRally(s).winChance)),
};

/**
 * How a human might translate the UI words back into rough numbers: the middle
 * of each word's band (see RESPONSE_CONFIG thresholds).
 */
const LIKELIHOOD_GUESS: Record<Likelihood, number> = { likely: 0.6, possible: 0.25, unlikely: 0.07 };
const COVERAGE_GUESS: Record<Coverage, number> = { covered: 0.85, contested: 0.5, exposed: 0.15 };

/** Value of a committed state using only what the player-facing UI shows (words, no numbers). */
export function readoutValue(state: MatchState): number {
  const rows = tacticalOutlook(state).rows;
  const total = rows.reduce((t, r) => t + LIKELIHOOD_GUESS[r.likelihood], 0) || 1;
  return rows.reduce((t, r) => t + LIKELIHOOD_GUESS[r.likelihood] * COVERAGE_GUESS[r.coverage], 0) / total;
}

/**
 * A skilled human with the player-facing UI: sees each possible rival shot as
 * likely/possible/unlikely and covered/contested/exposed – no percentages – and
 * picks the sequence that best covers the likely shots. Still searches every
 * sequence, so it is an optimistic human model.
 */
export const READER: Strategy = {
  id: "reader",
  label: "Reader (UI words only)",
  description: "Uses only the player-facing UI: likely/possible/unlikely × covered/contested/exposed per rival shot. Picks the sequence that best covers the likely shots.",
  create: () => (state) => searchBest(state, withBank(readoutValue)),
};

/** Value from the UI words for the shown plan only (a player who ignores the response rows). */
export function planReadoutValue(state: MatchState): number {
  const plan = tacticalOutlook(state).rows.find((r) => r.isPlan);
  return plan ? COVERAGE_GUESS[plan.coverage] : 0;
}

/**
 * Does not read the rival, with the same UI as Reader: only looks at whether
 * the shown plan is covered/contested/exposed and ignores the response rows.
 * Reader minus Plan follower = what reading the opponent is worth to a human.
 */
export const PLAN_FOLLOWER: Strategy = {
  id: "plan-follower",
  label: "Plan follower (UI)",
  description: "Same UI words as Reader, but only covers the shown plan and ignores the possible responses (does not read the rival).",
  create: () => (state) => searchBest(state, withBank(planReadoutValue)),
};

export const STRATEGIES: readonly Strategy[] = [RANDOM, GREEDY, saver(), OPTIMAL, PLAN_SOLVER, PLAN_FOLLOWER, READER];
