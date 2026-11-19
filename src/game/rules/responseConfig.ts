import type { CourtZone, HabitId, OpponentArchetype, RivalShotKind } from "@/types/game";

/**
 * How rivals respond after the player commits (Read → Commit → Response).
 * Pure data: the response system multiplies each shot's base tendency by every
 * rule whose condition matches what the player *visibly* did, then mixes the
 * result with the shown plan. Tune here, not in `systems/rivalResponse.ts`.
 */
export interface ResponseCondition {
  homeZone?: CourtZone;
  rivalZone?: CourtZone;
  /** Attack cards the player played this rally. */
  attackCardsAtLeast?: number;
  guardAtLeast?: number;
  homeFatigueAtLeast?: number;
  bigPoint?: boolean;
  /** An established habit from earlier rallies (`rules/habits.ts`). */
  habit?: HabitId;
}

export interface ResponseRule {
  shots: readonly RivalShotKind[];
  when: ResponseCondition;
  multiplier: number;
  /** Player-facing read, learnable from the scouting panel. */
  read: string;
}

export interface ArchetypeResponse {
  /** Chance they simply play the shown plan, whatever you do. */
  stick: number;
  rules: readonly ResponseRule[];
}

export interface ResponseConfig {
  common: readonly ResponseRule[];
  archetypes: Record<OpponentArchetype, ArchetypeResponse>;
  /** Response probability thresholds for the player-facing words. */
  likelihood: { likely: number; possible: number };
  /** Expected win chance thresholds for the outlook bands. */
  outlook: { unfavorableBelow: number; favorableAbove: number };
  /** Per-response win chance thresholds for covered / contested / exposed. */
  coverage: { coveredAt: number; contestedAt: number };
}

const NET: RivalShotKind[] = ["smash", "volley"];
const SAFE: RivalShotKind[] = ["lob", "drive"];

export const RESPONSE_CONFIG: ResponseConfig = {
  common: [
    { shots: NET, when: { rivalZone: "baseline" }, multiplier: 0.3, read: "Pushed back, they can't attack from the net." },
    { shots: SAFE, when: { rivalZone: "baseline" }, multiplier: 1.4, read: "From the back they lob or drive." },
  ],
  archetypes: {
    aggressor: {
      stick: 0.6,
      rules: [
        { shots: ["lob"], when: { homeZone: "net" }, multiplier: 1.5, read: "If you rush the net they sometimes lob." },
        { shots: ["smash"], when: { attackCardsAtLeast: 2 }, multiplier: 1.6, read: "Attack them and they hit back harder." },
        { shots: NET, when: { homeFatigueAtLeast: 2 }, multiplier: 1.5, read: "Tired legs invite their net attack." },
        { shots: ["smash"], when: { bigPoint: true }, multiplier: 2, read: "On big points they go for the smash." },
      ],
    },
    defender: {
      stick: 0.4,
      rules: [
        { shots: ["lob"], when: { homeZone: "net" }, multiplier: 3, read: "If you crowd the net, they lob – almost always." },
        { shots: SAFE, when: { attackCardsAtLeast: 2 }, multiplier: 1.5, read: "Under attack they absorb and reset." },
        { shots: ["volley"], when: { homeZone: "baseline" }, multiplier: 2.2, read: "If you stay deep, they step in to volley." },
        { shots: SAFE, when: { bigPoint: true }, multiplier: 1.5, read: "On big points they play it safe." },
      ],
    },
    controller: {
      stick: 0.5,
      rules: [
        { shots: ["lob"], when: { habit: "net" }, multiplier: 2.2, read: "Keep coming to the net and they'll lob you." },
        { shots: NET, when: { habit: "guard" }, multiplier: 1.8, read: "Hide behind Guard every point and they'll attack you." },
        { shots: SAFE, when: { habit: "attack" }, multiplier: 1.7, read: "Attack every point and they'll absorb it." },
        { shots: ["volley"], when: { homeZone: "baseline" }, multiplier: 1.4, read: "If you stay deep, they step in." },
      ],
    },
  },
  likelihood: { likely: 0.45, possible: 0.15 },
  outlook: { unfavorableBelow: 0.35, favorableAbove: 0.65 },
  coverage: { coveredAt: 0.65, contestedAt: 0.35 },
};
