import type {
  CourtZone,
  HabitId,
  OpponentArchetype,
  OpponentProfile,
  PlayerRole,
  PointStakes,
  RivalIntent,
  RivalMove,
  RivalShotKind,
} from "@/types/game";
import { RALLY_CONFIG } from "@/game/rules/rallyConfig";
import { pickWeighted } from "@/utils/random";

/** What the rivals can read before choosing their shot. */
export interface IntentContext {
  homeZone: CourtZone;
  stakes: PointStakes;
  homeFatigue: number;
  awayFatigue: number;
  homeMomentum: number;
  /** Established player habits (only the Controller reads them). */
  habits?: readonly HabitId[];
}

/** One situational adjustment to how likely a shot is. */
interface IntentRule {
  shots: readonly RivalShotKind[];
  when: (ctx: IntentContext) => boolean;
  multiplier: number;
  /** Shown to the player when this rule pushed them toward the chosen shot. */
  reason: string;
}

const NET_SHOTS: RivalShotKind[] = ["smash", "volley"];
const SAFE_SHOTS: RivalShotKind[] = ["lob", "drive"];
const isBig = (ctx: IntentContext) => ctx.stakes.level !== "normal";
const has = (habit: HabitId) => (ctx: IntentContext) => ctx.habits?.includes(habit) ?? false;

/** Every opponent reads the home position. */
const COMMON_RULES: IntentRule[] = [
  { shots: ["lob"], when: (c) => c.homeZone === "net", multiplier: 1.6, reason: "You crowd the net – the lob is open." },
  { shots: ["smash"], when: (c) => c.homeZone === "baseline", multiplier: 0.7, reason: "" },
];

/** How each archetype reacts. Multipliers above 1 also explain the choice. */
const ARCHETYPE_RULES: Record<OpponentArchetype, IntentRule[]> = {
  aggressor: [
    { shots: NET_SHOTS, when: isBig, multiplier: 1.7, reason: "Big point – they go for the kill." },
    { shots: NET_SHOTS, when: (c) => c.homeFatigue >= 2, multiplier: 1.4, reason: "You look tired – they attack." },
    { shots: NET_SHOTS, when: (c) => c.awayFatigue >= 2, multiplier: 0.5, reason: "" },
    { shots: SAFE_SHOTS, when: (c) => c.awayFatigue >= 2, multiplier: 1.5, reason: "They are tired and stay back." },
  ],
  defender: [
    { shots: SAFE_SHOTS, when: isBig, multiplier: 1.7, reason: "Big point – they play it safe." },
    { shots: ["lob"], when: (c) => c.homeMomentum >= 2, multiplier: 1.5, reason: "They slow the game down to break your momentum." },
    { shots: NET_SHOTS, when: (c) => c.homeFatigue >= 2, multiplier: 1.3, reason: "You look tired – they finally step in." },
  ],
  // Reads your habits from earlier rallies and plans against them.
  controller: [
    { shots: ["lob"], when: has("net"), multiplier: 2.2, reason: "You keep coming to the net – they've seen it." },
    { shots: NET_SHOTS, when: has("guard"), multiplier: 1.8, reason: "You keep building guard – they come at you." },
    { shots: SAFE_SHOTS, when: has("attack"), multiplier: 1.7, reason: "You attack with everything – they absorb and wait." },
  ],
};

export interface IntentWeight {
  move: RivalMove;
  weight: number;
  reasons: string[];
}

/** Likelihood of each move in this situation, with the reasons that raised it. */
export function intentWeights(opponent: OpponentProfile, ctx: IntentContext): IntentWeight[] {
  const rules = [...COMMON_RULES, ...ARCHETYPE_RULES[opponent.archetype]];
  return opponent.moves.map((move) => {
    let weight = opponent.tendencies[move.weight];
    const reasons: string[] = [];
    for (const rule of rules) {
      if (!rule.shots.includes(move.kind) || !rule.when(ctx)) continue;
      weight *= rule.multiplier;
      if (rule.multiplier > 1 && rule.reason) reasons.push(rule.reason);
    }
    return { move, weight, reasons };
  });
}

export interface IntentRoll {
  intent: RivalIntent;
  rngState: number;
}

/**
 * Pick the rivals' plan for the coming rally: their tendencies adjusted by
 * the situation, then the player best suited to the shot is likely to hit it.
 */
export function chooseIntent(opponent: OpponentProfile, ctx: IntentContext, rngState: number): IntentRoll {
  const choice = pickWeighted(rngState, intentWeights(opponent, ctx), (w) => w.weight);
  const { move, reasons } = choice.value;
  const attr = RALLY_CONFIG.shotAttribute[move.kind];
  // Squared skill: a 5 hits the shot far more often than a 3.
  const hitter = pickWeighted(choice.state, opponent.team.players, (p) => p.attributes[attr] ** 2);
  const role: PlayerRole = hitter.value.role;
  return { intent: { move, hitter: role, reasons }, rngState: hitter.state };
}
