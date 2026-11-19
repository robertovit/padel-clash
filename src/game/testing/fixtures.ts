import type { MatchState } from "@/types/game";
import { createMatch } from "@/game/engine/match";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { TIDE_BREAKERS } from "@/data/opponents/rivals";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { CARDS, type CardId } from "@/data/cards/cards";

/** Test helpers only – not imported by app code. */
export const newMatch = (seed = 42): MatchState =>
  createMatch({ seed, tournament: COSTA_LIMA_OPEN, home: HOME_TEAM, opponent: TIDE_BREAKERS, deck: buildDeck(STARTER_DECK) });

/** Replace the hand with specific cards (uids `t-<index>`). */
export function withHand(state: MatchState, ...ids: CardId[]): MatchState {
  const hand = ids.map((id, i) => ({ uid: `t-${i}`, def: CARDS[id] }));
  return { ...state, deck: { ...state.deck, hand } };
}

export function withRally(state: MatchState, rally: Partial<MatchState["rally"]>): MatchState {
  return { ...state, rally: { ...state.rally, ...rally } };
}

export const totalCards = (s: MatchState) =>
  s.deck.draw.length + s.deck.hand.length + s.deck.discard.length + s.rally.played.length;
