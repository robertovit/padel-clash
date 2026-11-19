import type { CardInstance, DeckState } from "@/types/game";
import { MAX_HAND_SIZE } from "@/game/rules/energy";
import { shuffle } from "@/utils/random";

export interface DeckRoll {
  deck: DeckState;
  rngState: number;
}

/** Draw cards, reshuffling the discard pile into the draw pile when it runs out. */
export function drawCards(deck: DeckState, count: number, rngState: number): DeckRoll {
  let draw = [...deck.draw];
  let discard = [...deck.discard];
  const hand = [...deck.hand];
  let state = rngState;

  for (let i = 0; i < count && hand.length < MAX_HAND_SIZE; i++) {
    if (draw.length === 0) {
      if (discard.length === 0) break;
      const roll = shuffle(state, discard);
      draw = roll.value;
      discard = [];
      state = roll.state;
    }
    const card = draw.shift();
    if (card) hand.push(card);
  }

  return { deck: { draw, hand, discard }, rngState: state };
}

/** Move the hand and any played cards to the discard pile. */
export function discardAll(deck: DeckState, played: readonly CardInstance[]): DeckState {
  return { draw: deck.draw, hand: [], discard: [...deck.discard, ...played, ...deck.hand] };
}
