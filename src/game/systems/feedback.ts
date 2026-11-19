import type { CalloutTone, MatchState, RallyCallout } from "@/types/game";
import { STATUSES } from "@/data/statuses";
import { getStacks } from "@/game/rules/statuses";

/** Kept as aliases for UI code. */
export type PlayFeedback = RallyCallout;
export type FeedbackTone = CalloutTone;

/**
 * Describe what a card play changed, by diffing the state before and after.
 * Reads only engine state, so it never drifts from the actual rules.
 */
export function describePlay(before: MatchState, after: MatchState, cost: number): RallyCallout[] {
  const out: RallyCallout[] = [];
  const pressure = after.rally.pressure - before.rally.pressure;
  const guard = after.rally.guard - before.rally.guard;
  const energy = after.energy.current - before.energy.current + cost;

  if (pressure > 0) out.push({ text: `+${pressure} Pressure`, tone: "lime", anchor: "home" });
  if (guard > 0) out.push({ text: `+${guard} Guard`, tone: "teal", anchor: "home" });
  if (energy > 0) out.push({ text: `+${energy} Energy`, tone: "lime", anchor: "home" });

  const homeMove = after.rally.positions.home;
  if (homeMove !== before.rally.positions.home) {
    out.push({ text: homeMove === "net" ? "To the net" : homeMove === "mid" ? "To mid court" : "Drop back", tone: "teal", anchor: "home" });
  }
  if (after.rally.positions.away !== before.rally.positions.away) {
    out.push({ text: `Pushed to ${after.rally.positions.away}`, tone: "lime", anchor: "away" });
  }

  for (const team of ["home", "away"] as const) {
    const tired = after.fatigue[team] - before.fatigue[team];
    if (tired > 0) out.push({ text: `+${tired} Fatigue`, tone: team === "home" ? "flare" : "lime", anchor: team });
    if (tired < 0) out.push({ text: `${tired} Fatigue`, tone: team === "home" ? "lime" : "flare", anchor: team });
    for (const def of Object.values(STATUSES)) {
      const gained = getStacks(after.statuses[team], def.id) - getStacks(before.statuses[team], def.id);
      // A card that strips a status (e.g. Rulo breaking their Momentum).
      if (gained < 0 && team === "away" && def.polarity === "buff") {
        out.push({ text: `${def.name} broken`, tone: "lime", anchor: team });
        continue;
      }
      if (gained <= 0) continue;
      // Debuffs on the rivals are good news for the player.
      const good = (def.polarity === "buff") === (team === "home");
      out.push({ text: `+${gained} ${def.name}`, tone: good ? "lime" : "flare", anchor: team });
    }
  }
  return out;
}
