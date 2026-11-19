import type { HabitId, MatchState, PlayerRole, RivalIntent, RivalMove } from "@/types/game";
import { habitsOf } from "@/game/rules/habits";
import { RESPONSE_CONFIG, type ResponseCondition, type ResponseConfig } from "@/game/rules/responseConfig";
import { RALLY_CONFIG } from "@/game/rules/rallyConfig";
import { nextFloat } from "@/utils/random";

/**
 * Rival response (Read → Commit → Response). After the player commits, the
 * rivals either play their shown plan or react to what the player *visibly*
 * did. They read positions and the kind of commitment, never exact numbers,
 * so they are learnable but not omniscient.
 */

/** What the rivals can see after the player commits. */
export interface ResponseSignals {
  homeZone: MatchState["rally"]["positions"]["home"];
  rivalZone: MatchState["rally"]["positions"]["away"];
  attackCards: number;
  guard: number;
  homeFatigue: number;
  bigPoint: boolean;
  /** Established habits from earlier rallies. */
  habits: readonly HabitId[];
}

export function responseSignals(state: MatchState): ResponseSignals {
  return {
    homeZone: state.rally.positions.home,
    rivalZone: state.rally.positions.away,
    attackCards: state.rally.played.filter((c) => c.def.type === "attack").length,
    guard: state.rally.guard,
    homeFatigue: state.fatigue.home,
    bigPoint: state.rally.stakes.level !== "normal",
    habits: habitsOf(state.habits),
  };
}

function matches(when: ResponseCondition, s: ResponseSignals): boolean {
  return (
    (when.homeZone === undefined || when.homeZone === s.homeZone) &&
    (when.rivalZone === undefined || when.rivalZone === s.rivalZone) &&
    (when.attackCardsAtLeast === undefined || s.attackCards >= when.attackCardsAtLeast) &&
    (when.guardAtLeast === undefined || s.guard >= when.guardAtLeast) &&
    (when.homeFatigueAtLeast === undefined || s.homeFatigue >= when.homeFatigueAtLeast) &&
    (when.bigPoint === undefined || when.bigPoint === s.bigPoint) &&
    (when.habit === undefined || s.habits.includes(when.habit))
  );
}

export interface ResponseOption {
  move: RivalMove;
  hitter: PlayerRole;
  probability: number;
  /** Reads (tendencies) that pushed them toward this shot. */
  reads: string[];
  isPlan: boolean;
}

/** Probability of each rival shot given the plan and what the player committed. Sums to 1. */
export function responseDistribution(state: MatchState, config: ResponseConfig = RESPONSE_CONFIG): ResponseOption[] {
  const { opponent, rally } = state;
  const plan = rally.plan;
  const archetype = config.archetypes[opponent.archetype];
  const signals = responseSignals(state);
  const rules = [...config.common, ...archetype.rules].filter((r) => matches(r.when, signals));

  const weighted = opponent.moves.map((move) => {
    let weight = opponent.tendencies[move.weight];
    const reads: string[] = [];
    for (const rule of rules) {
      if (!rule.shots.includes(move.kind)) continue;
      weight *= rule.multiplier;
      if (rule.multiplier > 1) reads.push(rule.read);
    }
    return { move, weight, reads };
  });
  const total = weighted.reduce((t, w) => t + w.weight, 0) || 1;

  return weighted.map(({ move, weight, reads }) => {
    const isPlan = move.id === plan.move.id;
    const probability = (isPlan ? archetype.stick : 0) + (1 - archetype.stick) * (weight / total);
    // The planned hitter keeps the plan; a switched shot goes to the specialist for it.
    const attr = RALLY_CONFIG.shotAttribute[move.kind];
    const specialist = opponent.team.players.reduce((a, b) => (b.attributes[attr] > a.attributes[attr] ? b : a));
    return { move, hitter: isPlan ? plan.hitter : specialist.role, probability, reads, isPlan };
  });
}

const otherRole = (role: PlayerRole): PlayerRole => (role === "drive" ? "reves" : "drive");

/**
 * The committed state facing a given rival shot: the shot becomes the intent,
 * the threat follows it and the receiver is the cross-court player (or the
 * partner after ¡Mía!). Everything else – cards, positions, statuses – stays.
 */
export function withRivalShot(state: MatchState, move: RivalMove, hitter: PlayerRole, reads: string[] = []): MatchState {
  const intent: RivalIntent = { move, hitter, reasons: reads };
  return {
    ...state,
    rally: {
      ...state.rally,
      intent,
      threat: move.pressure,
      receiver: state.rally.receiverSwapped ? otherRole(hitter) : hitter,
    },
  };
}

export interface ResponseRoll {
  option: ResponseOption;
  rngState: number;
}

/** Draw the actual response with the match RNG (reproducible). */
export function drawResponse(state: MatchState, config: ResponseConfig = RESPONSE_CONFIG): ResponseRoll {
  const options = responseDistribution(state, config);
  const roll = nextFloat(state.rngState);
  let cursor = roll.value;
  const option = options.find((o) => (cursor -= o.probability) < 0) ?? options[options.length - 1]!;
  return { option, rngState: roll.state };
}

