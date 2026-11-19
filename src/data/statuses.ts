import type { StatusDefinition, StatusId } from "@/types/game";

export const STATUSES: Record<StatusId, StatusDefinition> = {
  momentum: {
    id: "momentum",
    name: "Momentum",
    polarity: "buff",
    description: "+1 Pressure per stack. Win a point to build it (max 3), lose a point to lose it all.",
  },
  focus: {
    id: "focus",
    name: "Focus",
    polarity: "buff",
    description: "Your next card costs 1 less Energy per stack. Used up when you play a card.",
  },
  exposed: {
    id: "exposed",
    name: "Exposed",
    polarity: "debuff",
    description: "Each stack gives the other team +2 Pressure this rally.",
  },
};

/** Fatigue is a team meter (0–5), not a status. Shown in tooltips and the panel. */
export const FATIGUE_DESCRIPTION =
  "Each point costs 1 Energy at the start of the next rally. Above 1 point, every extra point costs 1 Pressure (or rival Threat). Recovers 1 per rally.";
