import type { CardRole, CardType } from "@/types/game";

/**
 * Visual identity per card type (print colors from the editorial palette).
 * `ink` is the color printed on top of the type color.
 */
export const CARD_TYPE_STYLE: Record<CardType, { label: string; short: string; color: string; ink: string }> = {
  attack: { label: "Attack", short: "ATK", color: "var(--ed-red)", ink: "var(--ed-ink)" },
  defense: { label: "Defense", short: "DEF", color: "var(--ed-green)", ink: "var(--ed-ink)" },
  position: { label: "Position", short: "POS", color: "var(--ed-blue)", ink: "var(--ed-paper)" },
  tactic: { label: "Tactic", short: "TAC", color: "var(--ed-ink)", ink: "var(--ed-ball)" },
};

/** Deck roles: the plan a card serves (shown on the card footer and in the deck list). */
export const CARD_ROLE: Record<CardRole, { label: string; blurb: string }> = {
  net: { label: "Net", blurb: "pressure from the net" },
  glass: { label: "Glass", blurb: "defend, then counter" },
  read: { label: "Read", blurb: "answers to their shot" },
  tempo: { label: "Tempo", blurb: "energy, Focus, fatigue, cards" },
  power: { label: "Power", blurb: "raw pressure" },
};

/** Color for a card name: tactic cards print their name in ink, the rest in their type color. */
export const nameColor = (type: CardType) => (type === "tactic" ? "var(--ed-ink)" : CARD_TYPE_STYLE[type].color);
