import type { CardInstance, StatusEffect } from "@/types/game";
import { getStacks } from "./statuses";

export const BASE_ENERGY = 3;
export const MIN_ENERGY = 1;
export const HAND_SIZE = 5;
export const MAX_HAND_SIZE = 8;
/** Unspent energy that carries into the next rally. */
export const ENERGY_BANK_MAX = 2;

/** Energy carried over from what was left unspent. */
export function bankedEnergy(leftover: number): number {
  return Math.max(0, Math.min(ENERGY_BANK_MAX, leftover));
}

/** What a rally's leftover energy banks into the next one: temporary energy (Second Wind) is spent first and never banked. */
export function carriedEnergy(energy: { current: number; borrowed: number }): number {
  return bankedEnergy(energy.current - energy.borrowed);
}

/** Energy a card costs right now, after Focus discounts. */
export function effectiveCost(card: CardInstance, homeStatuses: readonly StatusEffect[]): number {
  return Math.max(0, card.def.cost - getStacks(homeStatuses, "focus"));
}

/** Energy available at the start of a rally: each point of team fatigue costs one. */
export function energyForRally(fatigue: number): number {
  return Math.max(MIN_ENERGY, BASE_ENERGY - fatigue);
}

/** Energy the next rally starts with if the rally ended now: fatigue-limited base plus what banks. */
export function nextRallyEnergy(fatigue: number, energy: { current: number; borrowed: number }): number {
  return energyForRally(fatigue) + carriedEnergy(energy);
}
