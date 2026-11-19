import type { Player } from "@/types/game";

/**
 * Playable characters. Each one leads with a different attribute.
 * Velez and Reyes form the current home team; Costa and Moreau are
 * waiting for character selection (Phase 5).
 */
export const MARCO_VELEZ: Player = {
  id: "velez",
  name: "Marco Velez",
  shortName: "VELEZ",
  role: "reves",
  hand: "right",
  style: "Power player – finishes from the backhand side",
  attributes: { power: 5, control: 3, defense: 2, movement: 3, stamina: 3, mental: 3 },
};

export const SOFIA_REYES: Player = {
  id: "reyes",
  name: "Sofia Reyes",
  shortName: "REYES",
  role: "drive",
  hand: "right",
  style: "Defensive anchor – reads the glass, never panics",
  attributes: { power: 2, control: 4, defense: 5, movement: 3, stamina: 4, mental: 4 },
};

export const LEO_COSTA: Player = {
  id: "costa",
  name: "Leo Costa",
  shortName: "COSTA",
  role: "drive",
  hand: "right",
  style: "Movement – covers every corner, restless at the net",
  attributes: { power: 3, control: 3, defense: 3, movement: 5, stamina: 4, mental: 2 },
};

export const ANDRE_MOREAU: Player = {
  id: "moreau",
  name: "André Moreau",
  shortName: "MOREAU",
  role: "reves",
  hand: "left",
  style: "Control – places the ball where nobody is",
  attributes: { power: 2, control: 5, defense: 3, movement: 3, stamina: 3, mental: 4 },
};

export const ROSTER: readonly Player[] = [MARCO_VELEZ, SOFIA_REYES, LEO_COSTA, ANDRE_MOREAU];
