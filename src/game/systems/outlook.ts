import type { MatchState, PlayerRole, RivalMove } from "@/types/game";
import { RESPONSE_CONFIG, type ResponseConfig } from "@/game/rules/responseConfig";
import { previewRally } from "./resolution";
import { responseDistribution, withRivalShot } from "./rivalResponse";

/**
 * Tactical outlook. Internally exact (expected win chance over every rival
 * response); the player only ever sees the words – band, likelihood and
 * coverage. Exact numbers are for `?dev` and the simulator.
 */

export type OutlookBand = "favorable" | "neutral" | "unfavorable";
export type Likelihood = "likely" | "possible" | "unlikely";
export type Coverage = "covered" | "contested" | "exposed";

export interface ResponseRow {
  move: RivalMove;
  hitter: PlayerRole;
  isPlan: boolean;
  likelihood: Likelihood;
  coverage: Coverage;
  reads: string[];
  /** Exact values – developer tools and simulation only, never shown to the player. */
  probability: number;
  winChance: number;
  home: number;
  away: number;
}

export interface Outlook {
  band: OutlookBand;
  /** Possible rival shots, most likely first. */
  rows: ResponseRow[];
  /** Exact expected win chance over all responses (dev/sim only). */
  winChance: number;
  /** Expected forecast margin home − rival (dev/sim only). */
  margin: number;
}

export const outlookBand = (chance: number, c: ResponseConfig = RESPONSE_CONFIG): OutlookBand =>
  chance < c.outlook.unfavorableBelow ? "unfavorable" : chance > c.outlook.favorableAbove ? "favorable" : "neutral";
export const likelihoodOf = (p: number, c: ResponseConfig = RESPONSE_CONFIG): Likelihood =>
  p >= c.likelihood.likely ? "likely" : p >= c.likelihood.possible ? "possible" : "unlikely";
export const coverageOf = (chance: number, c: ResponseConfig = RESPONSE_CONFIG): Coverage =>
  chance >= c.coverage.coveredAt ? "covered" : chance >= c.coverage.contestedAt ? "contested" : "exposed";

export function tacticalOutlook(state: MatchState, config: ResponseConfig = RESPONSE_CONFIG): Outlook {
  let winChance = 0;
  let margin = 0;
  const rows = responseDistribution(state, config)
    .filter((o) => o.probability > 0)
    .map((o) => {
      const p = previewRally(withRivalShot(state, o.move, o.hitter, o.reads));
      winChance += o.probability * p.winChance;
      margin += o.probability * (p.home - p.away);
      return {
        move: o.move,
        hitter: o.hitter,
        isPlan: o.isPlan,
        likelihood: likelihoodOf(o.probability, config),
        coverage: coverageOf(p.winChance, config),
        reads: o.reads,
        probability: o.probability,
        winChance: p.winChance,
        home: p.home,
        away: p.away,
      };
    })
    .sort((a, b) => b.probability - a.probability);
  return { band: outlookBand(winChance, config), rows, winChance, margin };
}
