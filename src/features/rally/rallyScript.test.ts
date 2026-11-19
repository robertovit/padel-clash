import { describe, expect, it } from "vitest";
import type { MatchState } from "@/types/game";
import { canPlayCard, endRally, nextRally, playCard } from "@/game";
import { newMatchState } from "@/store/matchStore";
import { nextInt } from "@/utils/random";
import { commitStep, type CommitStep } from "./commitStep";
import { buildRallyScript, stageAt, type RallyScript } from "./rallyScript";
import { finishingStroke, strokeOf } from "./strokes";
import { CARDS } from "@/data/cards/cards";

interface Played {
  before: MatchState;
  after: MatchState;
  commits: CommitStep[];
  script: RallyScript;
}

/** Plays rallies with a seeded "random affordable card" policy and builds a script for each. */
function playRallies(seed: number, rallies: number): Played[] {
  let state = newMatchState(seed);
  let rng = seed;
  const out: Played[] = [];
  for (let r = 0; r < rallies && !state.score.winner; r++) {
    const commits: CommitStep[] = [];
    // Every fourth rally is a deliberate save.
    for (let k = 0; k < (r % 4 === 3 ? 0 : 4); k++) {
      const roll = nextInt(rng, 0, state.deck.hand.length);
      rng = roll.state;
      const card = state.deck.hand[roll.value];
      // Stop playing on an out-of-range roll (saves energy some rallies).
      if (!card || !canPlayCard(state, card.uid).ok) break;
      const next = playCard(state, card.uid);
      const step = commitStep(state, next, card.uid);
      if (step) commits.push(step);
      state = next;
    }
    const outcome = endRally(state);
    if (!outcome.result) break;
    const replay = { before: state, after: outcome.state, result: outcome.result, commits };
    out.push({ before: state, after: outcome.state, commits, script: buildRallyScript(replay) });
    state = outcome.state.score.winner ? outcome.state : nextRally(outcome.state);
  }
  return out;
}

const SAMPLE = Array.from({ length: 12 }, (_, i) => 101 * (i + 1)).flatMap((seed) => playRallies(seed, 60));

describe("rally script – built only from the engine result", () => {
  it("covers enough situations to mean something", () => {
    expect(SAMPLE.length).toBeGreaterThan(200);
    const kinds = new Set(SAMPLE.map((p) => p.script.cause.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
    expect(SAMPLE.some((p) => p.script.actual.switched)).toBe(true);
    // (Winning without a card – "They miss" – is possible but too rare to appear here.)
    expect(SAMPLE.some((p) => p.script.decisive.kind === "beaten" && p.script.decisive.saved)).toBe(true);
    expect(SAMPLE.some((p) => p.script.decisive.kind === "winner")).toBe(true);
  });

  it("shows the engine's winner, cause and response", () => {
    for (const { script, after } of SAMPLE) {
      const result = after.rally.outcome!;
      expect(script.winner).toBe(result.winner);
      expect(script.cause).toEqual(result.cause);
      expect(script.actual.switched).toBe(result.response.switched);
      expect(script.actual.hitter).toBe(result.response.hitter);
      expect(script.actual.move.kind).toBe(result.response.actual);
      expect(script.bounce).toBe(result.decidedByLuck);
      expect(script.captions.result.big).toBe(result.winner === "home" ? "Point" : "Lost");
    }
  });

  it("plays one commit beat per card, in play order", () => {
    for (const { script, before } of SAMPLE) {
      const commits = script.beats.filter((b) => b.kind === "commit");
      expect(commits.map((b) => script.commits[b.step!]!.uid)).toEqual(before.rally.played.map((c) => c.uid));
      expect(script.beats.map((b) => b.kind).filter((k) => k !== "commit")).toEqual(["read", "response", "decisive", "tally", "result"]);
    }
  });

  it("per-card pressure and guard add up to what the engine resolved", () => {
    for (const { script, before } of SAMPLE) {
      expect(script.commits.reduce((n, c) => n + c.pressure, 0)).toBe(before.rally.pressure);
      expect(script.commits.reduce((n, c) => n + c.guard, 0)).toBe(before.rally.guard);
      expect(stageAt(script, 0, true).guard).toBe(before.rally.guard);
    }
  });

  it("every tally side adds up to its total", () => {
    for (const { script, after } of SAMPLE) {
      const result = after.rally.outcome!;
      for (const team of ["home", "away"] as const) {
        const side = script.tally[team];
        expect(side.total).toBe(result[team].total);
        expect(side.rows.reduce((n, r) => n + r.amount, 0)).toBe(side.total);
      }
    }
  });

  it("marks a read as paid only when its answer factor is in the result", () => {
    for (const { script, after } of SAMPLE) {
      const labels = after.rally.outcome!.factors.map((f) => f.label);
      for (const tag of script.readTags) {
        expect(tag.paid).toBe(labels.includes(`${tag.card} answers`) || labels.includes(`${tag.card} reads it`));
      }
    }
  });

  it("only shows your winning stroke when you won with a card that is a shot", () => {
    for (const { script, before } of SAMPLE) {
      const played = before.rally.played.map((c) => c.def);
      if (script.winner === "away") expect(script.decisive).toEqual({ kind: "beaten", saved: played.length === 0 });
      else if (played.length === 0) expect(script.decisive.kind).toBe("miss");
      else {
        expect(script.decisive.kind).toBe("winner");
        const expected = finishingStroke(played);
        if (script.decisive.kind === "winner") expect(script.decisive.finisher?.id).toBe(expected.def?.id);
      }
    }
  });

  it("moves players only where the cards moved them", () => {
    for (const { script, before, after } of SAMPLE) {
      const last = script.commits.at(-1);
      expect(last ? last.to.positions : script.start.positions).toEqual(before.rally.positions);
      expect(script.final.positions).toEqual(after.rally.positions);
      // The read beat shows the board before any card.
      expect(stageAt(script, 0, false).board).toEqual(script.start);
      expect(stageAt(script, 0, false).showPlan).toBe(true);
    }
  });

  it("falls back to the played cards when no commit steps were recorded", () => {
    const { before, after } = SAMPLE.find((p) => p.commits.length > 0)!;
    const script = buildRallyScript({ before, after, result: after.rally.outcome! });
    expect(script.commits.map((c) => c.uid)).toEqual(before.rally.played.map((c) => c.uid));
    const side = script.tally.home;
    expect(side.rows.reduce((n, r) => n + r.amount, 0)).toBe(side.total);
  });

  it("fast pace halves the timeline and keeps the order", () => {
    const { before, after, commits } = SAMPLE[0]!;
    const normal = buildRallyScript({ before, after, result: after.rally.outcome!, commits }, 1);
    const fast = buildRallyScript({ before, after, result: after.rally.outcome!, commits }, 0.5);
    expect(fast.total).toBeCloseTo(normal.total / 2, 9);
    expect(fast.beats.map((b) => b.kind)).toEqual(normal.beats.map((b) => b.kind));
  });
});

describe("strokes", () => {
  it("every card that is a shot has a stroke; tactics without a ball contact do not", () => {
    const noStroke = Object.values(CARDS).filter((c) => !strokeOf(c)).map((c) => c.id);
    expect(noStroke.sort()).toEqual(["callIt", "lectura", "respiro", "secondWind", "timeout"]);
  });
});
