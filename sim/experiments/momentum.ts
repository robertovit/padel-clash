import type { MatchState, OpponentProfile, StatusEffect, TeamId } from "@/types/game";
import { getStacks } from "@/game";
import { CURRENT_MODEL, type RallyModel } from "../models";

/**
 * Momentum design alternatives as rally models (simulation only). Each one
 * resolves with the production `endRally` and then rewrites the Momentum
 * stacks the next rally starts with. Nothing in `src/` changes.
 */

const withMomentum = (list: readonly StatusEffect[], stacks: number): StatusEffect[] => {
  const rest = list.filter((s) => s.id !== "momentum");
  return stacks > 0 ? [...rest, { id: "momentum", stacks }] : rest;
};

type Rewrite = (before: MatchState, after: MatchState, team: TeamId, winner: TeamId) => number;

function variant(id: string, label: string, description: string, rewrite: Rewrite): RallyModel {
  return {
    id,
    label,
    description,
    evaluate: CURRENT_MODEL.evaluate,
    resolve: (state) => {
      const out = CURRENT_MODEL.resolve(state);
      const winner = out.result.winner;
      const statuses = { ...out.state.statuses };
      for (const team of ["home", "away"] as const) statuses[team] = withMomentum(statuses[team], rewrite(state, out.state, team, winner));
      return { ...out, state: { ...out.state, statuses } };
    },
  };
}

const now = (s: MatchState, team: TeamId) => getStacks(s.statuses[team], "momentum");
const gameEnded = (before: MatchState, after: MatchState) =>
  after.score.games.home + after.score.games.away + after.score.sets.home + after.score.sets.away !==
  before.score.games.home + before.score.games.away + before.score.sets.home + before.score.sets.away;

export const MOMENTUM_VARIANTS: readonly RallyModel[] = [
  variant("mom-off", "No momentum", "Counterfactual: Momentum never builds (measures its total effect).", () => 0),
  variant("mom-cap2", "Cap 2", "Momentum capped at 2 instead of 3.", (_b, a, t) => Math.min(2, now(a, t))),
  variant("mom-half", "Keep half on loss", "Losing a point keeps half the stacks (rounded down) instead of clearing them.", (b, a, t, w) =>
    t === w ? now(a, t) : Math.floor(now(b, t) / 2),
  ),
  variant("mom-decay", "Decay (−1 on loss)", "Momentum fades one stack per point not won instead of clearing (with point-only timing this is what decay means).", (b, a, t, w) =>
    t === w ? now(a, t) : Math.max(0, now(b, t) - 1),
  ),
  variant("mom-game", "Reset each game", "Production rules, plus both teams' Momentum clears when a game (or set) ends.", (b, a, t) => (gameEnded(b, a) ? 0 : now(a, t))),
  variant("mom-big1", "Big points +1", "Winning a big point gives +1 Momentum like any other point (not +2).", (b, a, t, w) =>
    t === w ? Math.min(3, now(b, t) + 1) : now(a, t),
  ),
];

/** Opponent with every shot's threat shifted (sensitivity experiment, not a proposal). */
export function shiftThreat(opponent: OpponentProfile, delta: number): OpponentProfile {
  return { ...opponent, moves: opponent.moves.map((m) => ({ ...m, pressure: m.pressure + delta })) };
}
