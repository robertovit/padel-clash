import type { MatchState } from "@/types/game";
import { describeSituation, type RallySituation } from "@/game";

const cache = new WeakMap<MatchState, RallySituation>();

/** `describeSituation` once per board: the panel and the action area both read it, and it runs a search. */
export function situationOf(match: MatchState): RallySituation {
  let hit = cache.get(match);
  if (!hit) {
    hit = describeSituation(match);
    cache.set(match, hit);
  }
  return hit;
}
