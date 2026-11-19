import type { CardInstance } from "@/types/game";
import { CARDS, type CardId } from "./cards";
import { cardDef, type DeckCardId } from "./upgrades";

/** Card list of the starter deck, 14 cards. */
export const STARTER_DECK: readonly CardId[] = [
  "bandeja",
  "bandeja",
  "vibora",
  "porTres",
  "poach",
  "globo",
  "globo",
  "chiquita",
  "wallRebound",
  "wallRebound",
  "splitStep",
  "callIt",
  "secondWind",
  "bandeja",
];

/** Every card id rewards can offer (the whole library for now). */
export const REWARD_POOL: readonly CardId[] = Object.keys(CARDS) as CardId[];

export const isCardId = (id: string): id is CardId => id in CARDS;

/** Card instances for a deck list (library cards and trained "+" cards). */
export function buildDeck(ids: readonly DeckCardId[]): CardInstance[] {
  return ids.map((id, index) => ({ uid: `${id}-${index}`, def: cardDef(id) }));
}
