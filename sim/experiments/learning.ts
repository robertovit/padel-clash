import type { CardDefinition, MatchState } from "@/types/game";
import { canPlayCard, describeSituation, playCard, previewRally } from "@/game";
import type { RallyModel } from "../models";
import { BANK_VALUE, OPTIMAL, nextRallyEnergy, readoutValue, searchBest, type Strategy } from "../strategies";
import { coverageAdvice } from "./coaching";

/**
 * Learning-curve experiment profiles (simulation only, no rule changes).
 * Each profile changes ONE thing relative to a neighbour so the gaps between
 * Greedy/Saver and Optimal can be attributed to a cause.
 *
 *   exact odds  : Greedy → Greedy+bank (energy) → Search (sequences) → Optimal (both)
 *   UI only     : Words greedy (no meter) → UI greedy (words + Clash meter) → UI greedy+bank → Coached → Reader
 *   other       : Face value (reads printed numbers only), Hint saver (production "Tough point" hint)
 */

/** One card at a time while `value` improves (Greedy's loop with a pluggable value). */
export function stepwise(state: MatchState, value: (s: MatchState) => number, stop?: (s: MatchState) => boolean): MatchState {
  let m = state;
  for (;;) {
    if (stop?.(m)) return m;
    const current = value(m);
    let best: { state: MatchState; v: number } | null = null;
    for (const card of m.deck.hand) {
      if (!canPlayCard(m, card.uid).ok) continue;
      const next = playCard(m, card.uid);
      const v = value(next);
      if (!best || v > best.v + 1e-9) best = { state: next, v };
    }
    if (!best || best.v <= current + 1e-9) return m;
    m = best.state;
  }
}

const bank = (value: (s: MatchState) => number) => (s: MatchState) => value(s) + BANK_VALUE * nextRallyEnergy(s);
const exact = (model: RallyModel) => (s: MatchState) => model.evaluate(s).chance;

export const GREEDY_BANK: Strategy = {
  id: "greedy-bank",
  label: "Greedy + bank value",
  description: "Greedy (one card at a time, exact odds) that also values energy carried into the next rally.",
  create: (_seed, model) => (s) => stepwise(s, bank(exact(model))),
};

export const SEARCH_NO_BANK: Strategy = {
  id: "search",
  label: "Search, no bank value",
  description: "Exhaustive card-sequence search with exact odds, but energy has no value beyond this rally.",
  create: (_seed, model) => (s) => searchBest(s, exact(model)),
};

export const WORDS_GREEDY: Strategy = {
  id: "words-greedy",
  label: "Words greedy (no meter)",
  description: "UI words only (no Clash meter numbers), one card at a time while the readout improves, no saving.",
  create: () => (s) => stepwise(s, readoutValue),
};

/**
 * What a mid-skill human sees: the outlook words plus the Clash meter
 * (pressure vs. plan threat, no rolls). One meter point is worth less than
 * any word change, so the words lead and the meter breaks ties.
 */
export const METER_WEIGHT = 0.01;
export const uiValue = (s: MatchState) => {
  const p = previewRally(s);
  return readoutValue(s) + METER_WEIGHT * Math.max(-10, Math.min(10, p.home - p.away));
};

export const UI_GREEDY: Strategy = {
  id: "ui-greedy",
  label: "UI greedy",
  description: "Mid-skill human model: outlook words + Clash meter, one card at a time while it improves, no saving.",
  create: () => (s) => stepwise(s, uiValue),
};

export const UI_GREEDY_BANK: Strategy = {
  id: "ui-greedy-bank",
  label: "UI greedy + bank",
  description: "UI greedy that values carried energy (what an 'energy carries over' lesson would teach).",
  create: () => (s) => stepwise(s, bank(uiValue)),
};

/**
 * UI greedy + bank that follows the prototype coverage advice: when the
 * advice names cards for a likely, uncovered shot, it plays the first named
 * card before continuing one card at a time.
 */
export const COACHED: Strategy = {
  id: "coached",
  label: "Coached (prototype hints)",
  description: "UI greedy + bank that follows the prototype coverage advice (sim/experiments/coaching.ts).",
  create: () => (s) => {
    let m = s;
    for (let i = 0; i < 3; i++) {
      const advice = coverageAdvice(m);
      const card = advice && m.deck.hand.find((c) => c.def.name === advice.cards[0] && canPlayCard(m, c.uid).ok);
      if (!card) break;
      m = playCard(m, card.uid);
    }
    return stepwise(m, bank(uiValue));
  },
};

/** Printed numbers only: unconditional pressure + guard. Ignores positions, answers, statuses and the rivals. */
export function faceValue(def: CardDefinition): number {
  return def.effects.reduce((t, e) => {
    if (e.kind === "pressure" && !e.condition) return t + e.amount;
    if (e.kind === "guard") return t + e.amount;
    return t;
  }, 0);
}

export const FACE_VALUE: Strategy = {
  id: "face-value",
  label: "Face value",
  description: "Novice model: plays the biggest printed Pressure/Guard it can afford until out of energy; Second Wind first when it unlocks a card.",
  create: () => (s) => {
    let m = s;
    for (;;) {
      const playable = m.deck.hand.filter((c) => canPlayCard(m, c.uid).ok && faceValue(c.def) > 0);
      const blocked = m.deck.hand.some((c) => faceValue(c.def) > 0 && c.def.cost > m.energy.current);
      const wind = m.deck.hand.find((c) => c.def.id === "secondWind" && canPlayCard(m, c.uid).ok);
      if (wind && blocked) {
        m = playCard(m, wind.uid);
        continue;
      }
      const pick = playable.sort((a, b) => faceValue(b.def) - faceValue(a.def) || a.def.cost - b.def.cost)[0];
      if (!pick) return m;
      m = playCard(m, pick.uid);
    }
  },
};

/** Greedy that concedes a normal point whenever the production "Tough point" hint shows (measures that hint). */
export const HINT_SAVER: Strategy = {
  id: "hint-saver",
  label: "Greedy + Tough-point hint",
  description: "Greedy that plays nothing when the production hint says 'Tough point' (its only saving rule).",
  create: (_seed, model) => (s) => (describeSituation(s).tip.startsWith("Tough point") ? s : stepwise(s, exact(model))),
};

export const LEARNING_STRATEGIES: readonly Strategy[] = [
  GREEDY_BANK,
  SEARCH_NO_BANK,
  WORDS_GREEDY,
  UI_GREEDY,
  UI_GREEDY_BANK,
  COACHED,
  FACE_VALUE,
  HINT_SAVER,
];

/** What a profile gave up versus Optimal from the same state, one row per rally. */
export interface RegretRow {
  /** Optimal's exact expected win chance minus the profile's (this rally only). */
  chanceGap: number;
  /** Energy the profile carries into the next rally minus Optimal's. */
  carryGap: number;
  /** Card ids only the profile / only Optimal played. */
  onlyProfile: string[];
  onlyOptimal: string[];
}

/**
 * Wraps a profile so every decision is also compared with Optimal's from the
 * same state. The game follows the profile; Optimal's choice is only recorded.
 */
export function shadowed(profile: Strategy, log: RegretRow[]): Strategy {
  return {
    ...profile,
    id: `${profile.id}-shadow`,
    create: (seed, model) => {
      const decide = profile.create(seed, model);
      const optimal = OPTIMAL.create(seed, model);
      return (s) => {
        const mine = decide(s);
        const best = optimal(s);
        const ids = (m: MatchState) => m.rally.played.map((c) => c.def.id);
        const diff = (a: string[], b: string[]) => {
          const rest = [...b];
          return a.filter((id) => {
            const i = rest.indexOf(id);
            if (i < 0) return true;
            rest.splice(i, 1);
            return false;
          });
        };
        log.push({
          chanceGap: model.evaluate(best).chance - model.evaluate(mine).chance,
          carryGap: nextRallyEnergy(mine) - nextRallyEnergy(best),
          onlyProfile: diff(ids(mine), ids(best)),
          onlyOptimal: diff(ids(best), ids(mine)),
        });
        return mine;
      };
    },
  };
}
