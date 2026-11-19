import type { MatchState, RallyCauseKind } from "@/types/game";
import { RESPONSE_CONFIG, answerHints, bestReachableChance, carriedEnergy, describeSituation, expectedWinChance, nextRallyEnergy, playCard, searchBestPlay, type TipKind } from "@/game";
import { CURRENT_MODEL, type RallyModel } from "../models";
import { greedyPlay, type Strategy } from "../strategies";
import { UI_GREEDY, stepwise, uiValue } from "./learning";

/**
 * Energy-economy feedback validation (simulation only). Hint-following
 * profiles model a player who acts on what the panel says; Reader and Optimal
 * never read hints and are only observed (frequency and agreement).
 *
 * Hint generations (all read the production `describeSituation` / `answerHints`):
 * - old: before the feedback milestone, the only actionable hint was "Tough point"
 *   (best reachable < 25 %, normal point), re-evaluated after every card
 * - v1: "Tough point" before the first card + the energy-saving hint after (feedback milestone)
 * - v2: v1 + the "enough" hint after a commitment (concentration milestone)
 */

const oldTough = (s: MatchState) => s.rally.stakes.level === "normal" && s.rally.phase === "planning" && bestReachableChance(s) < 0.25;
const stopOn = (kinds: readonly TipKind[]) => (s: MatchState) => kinds.includes(describeSituation(s).tipKind);
export const V1_STOP = stopOn(["tough", "save"]);
export const V2_STOP = stopOn(["tough", "save", "enough"]);
/** How much a player trusts an "Answers the likely …" tag (≈ one coverage-word step on a possible row). */
export const CHIP_TRUST = 0.03;

export const UI_GREEDY_OLD: Strategy = {
  id: "ui-greedy-old",
  label: "UI greedy + old hints",
  description: "UI greedy that stops (or concedes) whenever the pre-feedback 'Tough point' hint shows.",
  create: () => (s) => stepwise(s, uiValue, oldTough),
};

export const UI_GREEDY_V1: Strategy = {
  id: "ui-greedy-v1",
  label: "UI greedy + hints v1",
  description: "UI greedy that stops whenever 'Tough point' or the energy-saving hint shows.",
  create: () => (s) => stepwise(s, uiValue, V1_STOP),
};

/** Stepwise play that stops on `stop` and gives cards with an answer tag (in the state before playing) a small bonus. */
function tagAware(value: (s: MatchState) => number, stop: (s: MatchState) => boolean) {
  return (start: MatchState) => {
    let m = start;
    for (;;) {
      if (stop(m)) return m;
      const tags = answerHints(m);
      const current = value(m);
      let best: { state: MatchState; v: number } | null = null;
      for (const card of m.deck.hand) {
        const next = playCard(m, card.uid);
        if (next === m || next.rally.played.length === m.rally.played.length) continue;
        const v = value(next) + (tags[card.uid] ? CHIP_TRUST : 0);
        if (!best || v > best.v + 1e-9) best = { state: next, v };
      }
      if (!best || best.v <= current + 1e-9) return m;
      m = best.state;
    }
  };
}

export const UI_GREEDY_V1_TAGS: Strategy = {
  id: "ui-greedy-v1-tags",
  label: "UI greedy + hints v1 + tags",
  description: "UI greedy + hints v1 that also leans toward cards tagged 'Answers the likely …'.",
  create: () => tagAware(uiValue, V1_STOP),
};

export const UI_GREEDY_V2_TAGS: Strategy = {
  id: "ui-greedy-v2-tags",
  label: "UI greedy + hints v2 + tags",
  description: "UI greedy + tags that also stops adding cards when the 'more cards add little' hint shows.",
  create: () => tagAware(uiValue, V2_STOP),
};

export function saverWith(stop: (s: MatchState) => boolean, label: string, id: string, threshold = 0.35): Strategy {
  return {
    id,
    label,
    description: `Saver whose greedy build also stops when ${label.toLowerCase()} say so.`,
    create: (_seed, model) => (state) => {
      const plan = greedyPlay(state, model.evaluate, stop);
      if (state.rally.stakes.level !== "normal") return plan;
      return model.evaluate(plan).chance < threshold ? state : plan;
    },
  };
}
export const SAVER_V2 = saverWith(V2_STOP, "Saver + hints v2", "saver-v2");

export const FEEDBACK_STRATEGIES: readonly Strategy[] = [UI_GREEDY, UI_GREEDY_OLD, UI_GREEDY_V1, UI_GREEDY_V1_TAGS, UI_GREEDY_V2_TAGS, SAVER_V2];

/** What the player saw during one rally of a profile's play, and what the profile did with it. */
export interface HintObservation {
  /** Tip kind at each prefix of the committed sequence (index 0 = before any card). */
  tips: TipKind[];
  /** Answer tags in hand before the first card. */
  tagsAtStart: number;
  /** Card ids that were played while tagged (in the state right before playing). */
  playedTagged: string[];
  /** Did the profile play more cards after the energy-saving hint first appeared? */
  continuedAfterSave: boolean;
  won: boolean;
  /** For tagged plays: did the tag's shot come (answer triggered)? null if no tagged play. */
  taggedAnswerHit: boolean | null;
  cause: RallyCauseKind;
  /** The decision differs from `baseline` from the same state (null when no baseline). */
  differs: boolean | null;
}

const ANSWER_HIT: Record<string, (actual: string, switched: boolean) => boolean> = {
  bandeja: (a) => a === "lob",
  chiquita: (a) => a === "volley",
  wallRebound: (a) => a === "smash" || a === "drive",
  splitStep: (_a, sw) => sw,
};

/**
 * Wrap a profile so every rally records what the hints said along its chosen
 * sequence. The game follows the profile. With `baseline`, also records
 * whether the baseline would have committed differently from the same state.
 */
export function observed(profile: Strategy, log: HintObservation[], baseline?: Strategy): { strategy: Strategy; model: RallyModel } {
  let pending: Omit<HintObservation, "won" | "taggedAnswerHit" | "cause"> | null = null;
  const strategy: Strategy = {
    ...profile,
    create: (seed, model) => {
      const decide = profile.create(seed, model);
      const base = baseline?.create(seed, model);
      return (start) => {
        const planned = decide(start);
        const tips: TipKind[] = [];
        const playedTagged: string[] = [];
        let tagsAtStart = 0;
        let walk = start;
        let saveAt = -1;
        for (let i = 0; i <= planned.rally.played.length; i++) {
          const kind = describeSituation(walk).tipKind;
          tips.push(kind);
          if (kind === "save" && saveAt < 0) saveAt = i;
          if (i === planned.rally.played.length) break;
          const tags = answerHints(walk);
          if (i === 0) tagsAtStart = Object.keys(tags).length;
          const card = planned.rally.played[i]!;
          // Draws during the walk follow the real deck, so the uid is in hand at this point.
          if (tags[card.uid]) playedTagged.push(card.def.id);
          walk = playCard(walk, card.uid);
        }
        const ids = (m: MatchState) => m.rally.played.map((c) => c.uid).join(",");
        pending = {
          tips,
          tagsAtStart,
          playedTagged,
          continuedAfterSave: saveAt >= 0 && saveAt < planned.rally.played.length,
          differs: base ? ids(base(start)) !== ids(planned) : null,
        };
        return planned;
      };
    },
  };
  const model: RallyModel = {
    ...CURRENT_MODEL,
    resolve: (state) => {
      const out = CURRENT_MODEL.resolve(state);
      if (pending) {
        const hit = pending.playedTagged.map((id) => ANSWER_HIT[id]?.(out.result.response.actual, out.result.response.switched) ?? false);
        log.push({ ...pending, won: out.result.winner === "home", taggedAnswerHit: hit.length ? hit.some(Boolean) : null, cause: out.result.cause.kind });
        pending = null;
      }
      return out;
    },
  };
  return { strategy, model };
}


/**
 * Experiment: the "enough" hint with a different energy worth than production
 * (`ENERGY_WORTH`), to find the value at which the advice actually helps.
 */
export function enoughAt(worth: number) {
  return (state: MatchState): boolean => {
    const { rally } = state;
    if (rally.phase !== "planning" || rally.stakes.level !== "normal" || rally.played.length === 0) return false;
    if (carriedEnergy(state.energy) <= 0) return false;
    if (expectedWinChance(state) < RESPONSE_CONFIG.outlook.unfavorableBelow) return false;
    const value = (s: MatchState) => expectedWinChance(s) + worth * nextRallyEnergy(s.fatigue.home, s.energy);
    const blind: MatchState = { ...state, deck: { ...state.deck, draw: [], discard: [] } };
    return searchBestPlay(blind, 6, value).cards.length === 0;
  };
}
export function uiGreedyEnoughAt(worth: number): Strategy {
  const enough = enoughAt(worth);
  return {
    id: `ui-greedy-enough-${worth}`,
    label: `UI greedy + v1 + tags + enough@${worth}`,
    description: `UI greedy + hints v1 + tags, stopping when the 'enough' rule with energy worth ${worth} fires.`,
    create: () => tagAware(uiValue, (s) => V1_STOP(s) || enough(s)),
  };
}
