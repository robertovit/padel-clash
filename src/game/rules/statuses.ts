import type { StatusEffect, StatusId } from "@/types/game";

export const MOMENTUM_CAP = 3;

export function getStacks(list: readonly StatusEffect[], id: StatusId): number {
  return list.find((s) => s.id === id)?.stacks ?? 0;
}

/** Add (or with negative stacks, remove) stacks. Empty statuses are dropped. */
export function addStacks(list: readonly StatusEffect[], id: StatusId, stacks: number): StatusEffect[] {
  const current = getStacks(list, id);
  const cap = id === "momentum" ? MOMENTUM_CAP : Infinity;
  const next = Math.min(cap, Math.max(0, current + stacks));
  const rest = list.filter((s) => s.id !== id);
  return next > 0 ? [...rest, { id, stacks: next }] : rest;
}

export function clearStatus(list: readonly StatusEffect[], id: StatusId): StatusEffect[] {
  return list.filter((s) => s.id !== id);
}
