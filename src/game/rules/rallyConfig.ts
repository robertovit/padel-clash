import type { AttributeId, CardType, CourtZone, RivalShotKind, TeamId } from "@/types/game";

/**
 * Shot-vs-position situations. Each one that matches the current rally adds
 * `amount` to `team`'s total. Kept as data so tuning never touches the resolver.
 */
export interface Matchup {
  shots: readonly RivalShotKind[];
  /** Only applies while the home team stands here. */
  homeAt?: CourtZone;
  /** Only applies while the rivals stand here. */
  rivalAt?: CourtZone;
  team: TeamId;
  amount: number;
  label: string;
  reason: string;
}

export interface RallyConfig {
  /** Each side rolls 0..varianceMax and adds it to its total. */
  varianceMax: number;
  /** Bonus for the home team while it holds the net. */
  netBonus: number;
  /** Bonus to the other side per Exposed stack. */
  exposedPerStack: number;
  /** Bonus per Momentum stack. */
  momentumPerStack: number;
  /** Attribute value that gives ±0; each point above/below is ±1. */
  attributeBaseline: number;
  /** Fatigue points a team can carry before it costs pressure. */
  fatigueGrace: number;
  /** Pressure/threat lost per fatigue point above the grace. */
  fatiguePenalty: number;
  /** Fatigue each team sheds at the start of a rally. */
  fatigueRecovery: number;
  maxFatigue: number;
  /** Big points (game/break/golden/set/match point). */
  bigPoint: {
    /** Rivals raise their level: extra threat. */
    rivalThreat: number;
    /** Momentum for winning a big point (a normal point gives 1). */
    momentumGain: number;
  };
  /** Which rival attribute powers each shot. */
  shotAttribute: Record<RivalShotKind, AttributeId>;
  /** Which home attribute the receiver uses in each zone. */
  receiveAttribute: Record<CourtZone, AttributeId>;
  /**
   * Playing at least one card of a type adds the team's best value of this
   * attribute (minus the baseline) once per rally.
   */
  cardTypeAttribute: Partial<Record<CardType, AttributeId>>;
  matchups: readonly Matchup[];
}

export const RALLY_CONFIG: RallyConfig = {
  varianceMax: 3,
  netBonus: 1,
  exposedPerStack: 2,
  momentumPerStack: 1,
  attributeBaseline: 3,
  fatigueGrace: 1,
  fatiguePenalty: 1,
  fatigueRecovery: 1,
  maxFatigue: 5,
  bigPoint: { rivalThreat: 1, momentumGain: 2 },
  shotAttribute: { smash: "power", drive: "power", volley: "movement", lob: "control" },
  receiveAttribute: { net: "movement", mid: "defense", baseline: "defense" },
  cardTypeAttribute: { attack: "power", position: "control", tactic: "control" },
  matchups: [
    {
      shots: ["lob"],
      homeAt: "net",
      team: "away",
      amount: 3,
      label: "Lob over the net team",
      reason: "their lob sailed over a team crowding the net",
    },
    {
      shots: ["smash"],
      homeAt: "baseline",
      team: "away",
      amount: -2,
      label: "Glass soaks the smash",
      reason: "the back glass soaked up their smash",
    },
    {
      shots: ["volley"],
      homeAt: "net",
      team: "away",
      amount: -2,
      label: "Volley met at the net",
      reason: "you met their volley at the net",
    },
    {
      shots: ["smash", "volley"],
      rivalAt: "baseline",
      team: "away",
      amount: -3,
      label: "Rivals pushed off the net",
      reason: "you pushed them off the net and took away their angle",
    },
  ],
};

export const ATTRIBUTE_LABELS: Record<AttributeId, string> = {
  power: "power",
  control: "control",
  defense: "defense",
  movement: "movement",
  stamina: "stamina",
  mental: "mental",
};

/** Team value of an attribute: the rounded average of both players. */
export function teamAttribute(players: readonly { attributes: Record<AttributeId, number> }[], id: AttributeId): number {
  const sum = players.reduce((total, p) => total + p.attributes[id], 0);
  return Math.round(sum / Math.max(1, players.length));
}

/** Fatigue a team can carry before it costs pressure: base grace plus stamina above the baseline. */
export function fatigueGrace(teamStamina: number, config: RallyConfig): number {
  return config.fatigueGrace + Math.max(0, teamStamina - config.attributeBaseline);
}
