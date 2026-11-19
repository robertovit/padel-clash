import { describe, expect, it } from "vitest";
import { OPPONENTS, STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";
import { GREEDY, OPTIMAL, RANDOM, STRATEGIES, saver } from "./strategies";
import { runMatch, runSuite } from "./runner";
import { CURRENT_MODEL } from "./models";
import { summarize } from "./metrics";

describe("simulation", () => {
  it("is reproducible: same seeds give identical results", () => {
    const run = () => runSuite({ strategies: STRATEGIES, opponents: OPPONENTS, matches: 3, firstSeed: 42 }).map((c) => summarize(c.records));
    expect(run()).toEqual(run());
  });

  it("different seeds give different matches", () => {
    const a = runMatch(GREEDY, TIDE_BREAKERS, 1).rallies.map((r) => r.won);
    const b = runMatch(GREEDY, TIDE_BREAKERS, 2).rallies.map((r) => r.won);
    expect(a).not.toEqual(b);
  });

  it("strategies are deterministic per match seed", () => {
    const m = newMatch(5);
    expect(RANDOM.create(7, CURRENT_MODEL)(m)).toEqual(RANDOM.create(7, CURRENT_MODEL)(m));
    expect(OPTIMAL.create(7, CURRENT_MODEL)(m)).toEqual(OPTIMAL.create(7, CURRENT_MODEL)(m));
  });

  it("records are consistent with the rules", () => {
    for (const strategy of [RANDOM, GREEDY, saver(), OPTIMAL]) {
      const match = runMatch(strategy, STONE_WALL, 3);
      // A one-set match to 4 games needs at least 16 rallies.
      expect(match.rallies.length).toBeGreaterThanOrEqual(16);
      for (const r of match.rallies) {
        expect(r.energyEnd).toBeGreaterThanOrEqual(0);
        expect(r.carried).toBeLessThanOrEqual(2);
        expect(r.chanceAfterCard).toHaveLength(r.cards.length);
        for (const c of [r.chanceBefore, r.chanceFinal, ...r.chanceAfterCard]) {
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("the saver concedes hopeless normal points but always plays big points", () => {
    const base = withRally(withHand(newMatch(), "splitStep", "chiquita"), { stakes: { level: "normal", label: null, teams: [] } });
    const plan = GREEDY.create(1, CURRENT_MODEL)(base);
    expect(plan.rally.played.length).toBeGreaterThan(0);
    expect(CURRENT_MODEL.evaluate(plan).chance).toBeLessThan(0.35);
    // Normal point: plays nothing, keeps the energy.
    expect(saver().create(1, CURRENT_MODEL)(base)).toBe(base);
    // Big point: plays the greedy plan anyway.
    const big = withRally(base, { stakes: { level: "game", label: "Game point", teams: ["away"] } });
    expect(saver().create(1, CURRENT_MODEL)(big)).toEqual(GREEDY.create(1, CURRENT_MODEL)(big));
  });

  it("card play rates never exceed 100 %", () => {
    const s = summarize(runSuite({ strategies: [OPTIMAL], opponents: [TIDE_BREAKERS], matches: 5, firstSeed: 1 })[0]!.records);
    for (const usage of Object.values(s.cards)) expect(usage.playRate).toBeLessThanOrEqual(1);
  });
});
