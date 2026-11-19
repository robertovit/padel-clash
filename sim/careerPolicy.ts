import type { CareerState } from "@/game";
import { chooseStop, reachableLanes, resolveStop, stopAt } from "@/game";
import { REWARD_POOL } from "@/data/cards/starterDeck";

/**
 * The pre-map career (one card reward between rounds), played on the map: take
 * the Clinic in the first column with `pick`, skip the second column. Its
 * offers are the same as the old reward's (same seed), so older experiments
 * (`audit.ts` career, `roles.ts` career) stay comparable.
 */
export function draftOnly(state: CareerState, pick: (options: string[]) => string | null): CareerState {
  while (state.leg) {
    const first = state.leg.lanes.length === 0;
    const lanes = reachableLanes(state);
    const lane = first ? (lanes.find((l) => stopAt(state, l)?.kind === "clinic") ?? lanes[0]!) : lanes[0]!;
    state = chooseStop(state, lane, REWARD_POOL);
    const stop = state.stop;
    state = resolveStop(state, first && stop?.kind === "clinic" ? pick(stop.options) : null);
  }
  return state;
}
