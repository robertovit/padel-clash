import type { HabitId, PlayHabits, RallyState } from "@/types/game";

/**
 * Player habits: what the player visibly did in earlier rallies of this match.
 * A habit counts once it shows in at least `HABIT_SHARE` of the rallies played,
 * after `HABIT_MIN_RALLIES`. Signals are the same ones the rival response
 * reads (zones, attack cards, guard) – never numbers the player can't see.
 */
export const HABIT_MIN_RALLIES = 3;
export const HABIT_SHARE = 0.5;

export const NO_HABITS: PlayHabits = { rallies: 0, receiving: 0, net: 0, attack: 0, guard: 0 };

/**
 * Count this rally's commitment (call with the board at End Rally). The server
 * starts at the net, so the net habit only counts rallies the rivals served.
 */
export function recordHabits(habits: PlayHabits, rally: RallyState, homeServed: boolean): PlayHabits {
  return {
    rallies: habits.rallies + 1,
    receiving: habits.receiving + (homeServed ? 0 : 1),
    net: habits.net + (!homeServed && rally.positions.home === "net" ? 1 : 0),
    attack: habits.attack + (rally.played.filter((c) => c.def.type === "attack").length >= 2 ? 1 : 0),
    guard: habits.guard + (rally.guard >= 1 ? 1 : 0),
  };
}

/** The habits that are established so far. */
export function habitsOf(habits: PlayHabits): HabitId[] {
  const out: HabitId[] = [];
  if (habits.receiving >= HABIT_MIN_RALLIES && habits.net / habits.receiving >= HABIT_SHARE) out.push("net");
  if (habits.rallies >= HABIT_MIN_RALLIES) {
    if (habits.attack / habits.rallies >= HABIT_SHARE) out.push("attack");
    if (habits.guard / habits.rallies >= HABIT_SHARE) out.push("guard");
  }
  return out;
}

/** Player-facing words for a habit ("you keep …"). */
export const HABIT_WORDS: Record<HabitId, string> = {
  net: "you keep coming to the net on their serve",
  attack: "you attack with two cards or more",
  guard: "you keep building Guard",
};
