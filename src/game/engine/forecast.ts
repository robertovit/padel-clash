import type { MatchState } from "@/types/game";
import { previewRally, type RallyPreview } from "@/game/systems/resolution";
import { tacticalOutlook } from "@/game/systems/outlook";
import { canPlayCard, playCard } from "./match";
import { carriedEnergy } from "@/game/rules/energy";

/** Forecast against the shown plan if the given card were played now; null if it can't be played. */
export function previewPlay(state: MatchState, uid: string): RallyPreview | null {
  if (!canPlayCard(state, uid).ok) return null;
  return previewRally(playCard(state, uid));
}

export interface PlaySearch {
  /** State after the best sequence (unchanged state if playing nothing is best). */
  state: MatchState;
  winChance: number;
  /** Card uids in play order. */
  cards: string[];
}

/** Expected win chance over every rival response (exact – dev, sim and hints only). */
export const expectedWinChance = (state: MatchState) => tacticalOutlook(state).winChance;

/**
 * Exhaustive search over card sequences from the current state: highest
 * expected win chance (over the rivals' possible responses), then most energy
 * left, then fewest cards. Identical cards are tried once per step. Draw effects
 * use the real deck order, so callers that must not peek at the deck should pass
 * a state with an empty draw pile.
 */
export function searchBestPlay(state: MatchState, maxDepth = 6, value: (s: MatchState) => number = expectedWinChance): PlaySearch {
  let best: PlaySearch = { state, winChance: value(state), cards: [] };
  const better = (s: MatchState, chance: number, cards: string[]) =>
    chance > best.winChance + 1e-9 ||
    (Math.abs(chance - best.winChance) < 1e-9 &&
      (carriedEnergy(s.energy) > carriedEnergy(best.state.energy) ||
        (carriedEnergy(s.energy) === carriedEnergy(best.state.energy) && cards.length < best.cards.length)));

  const visit = (s: MatchState, cards: string[]) => {
    if (cards.length > 0) {
      const chance = value(s);
      if (better(s, chance, cards)) best = { state: s, winChance: chance, cards };
    }
    if (cards.length >= maxDepth) return;
    const tried = new Set<string>();
    for (const card of s.deck.hand) {
      if (tried.has(card.def.id) || !canPlayCard(s, card.uid).ok) continue;
      tried.add(card.def.id);
      visit(playCard(s, card.uid), [...cards, card.uid]);
    }
  };
  visit(state, []);
  return best;
}

/**
 * Best win chance the player can still reach this rally with the cards in hand,
 * without knowing which cards a draw would bring.
 */
export function bestReachableChance(state: MatchState): number {
  const blind: MatchState = { ...state, deck: { ...state.deck, draw: [], discard: [] } };
  return searchBestPlay(blind).winChance;
}
