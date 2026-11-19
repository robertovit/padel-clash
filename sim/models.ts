import type { MatchState, RallyResult, RivalShotKind } from "@/types/game";
import { endRally, tacticalOutlook } from "@/game";

/** What a perfectly informed player can expect from a committed state. */
export interface Evaluation {
  /** Win chance (expected over any rival response the model allows). */
  chance: number;
  /** Forecast margin home − rival (expected). */
  margin: number;
}

/** Extra facts a model reports about how the rival actually responded. */
export interface ResponseInfo {
  planned: RivalShotKind;
  actual: RivalShotKind;
  switched: boolean;
}

/**
 * A rally model = how a committed rally is evaluated and resolved. The current
 * rules are one model; design experiments are others. Every model resolves
 * with the production `endRally`, so scoring, statuses and the resolution
 * formula are always the real ones.
 */
export interface RallyModel {
  id: string;
  label: string;
  description: string;
  evaluate: (state: MatchState) => Evaluation;
  resolve: (state: MatchState) => { state: MatchState; result: RallyResult; response?: ResponseInfo };
}

export const CURRENT_MODEL: RallyModel = {
  id: "current",
  label: "Production rules",
  description:
    "Read → Commit → Response: the rivals show a plan, then stick to it or react to what you committed (src/game/rules/responseConfig.ts).",
  evaluate: (state) => {
    const o = tacticalOutlook(state);
    return { chance: o.winChance, margin: o.margin };
  },
  resolve: (state) => {
    const outcome = endRally(state);
    if (!outcome.result) throw new Error("Rally could not be resolved");
    const r = outcome.result.response;
    return { state: outcome.state, result: outcome.result, response: { planned: r.plan, actual: r.actual, switched: r.switched } };
  },
};
