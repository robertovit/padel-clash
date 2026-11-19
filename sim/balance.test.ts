import { beforeAll, describe, expect, it } from "vitest";
import { OPPONENTS } from "@/data/opponents/rivals";
import { GREEDY, OPTIMAL, PLAN_FOLLOWER, PLAN_SOLVER, RANDOM, READER, saver } from "./strategies";
import { runSuite } from "./runner";
import { summarize, type Summary } from "./metrics";

/**
 * Balance guard: broad design expectations, not exact win rates (docs/BALANCING.md).
 * Fixed seeds 1001–1060 keep it deterministic; bounds are loose enough to survive
 * normal tuning but catch a game where reading or decisions stop mattering.
 */
const MATCHES = 60;
const FIRST_SEED = 1001;
type Results = Record<string, Record<string, Summary>>;
let results: Results;

beforeAll(() => {
  const strategies = [RANDOM, GREEDY, saver(), OPTIMAL, PLAN_SOLVER, PLAN_FOLLOWER, READER];
  const cells = runSuite({ strategies, opponents: OPPONENTS, matches: MATCHES, firstSeed: FIRST_SEED });
  results = {};
  for (const cell of cells) (results[cell.opponent.team.name] ??= {})[cell.strategy.id] = summarize(cell.records);
});

describe("balance guard", () => {
  for (const opponent of OPPONENTS) {
    const name = opponent.team.name;
    const r = (id: string) => results[name]![id]!;

    describe(name, () => {
      it("decisions matter: Optimal and Reader far outperform random play", () => {
        expect(r("optimal").pointWinRate).toBeGreaterThan(r("random").pointWinRate + 0.3);
        expect(r("reader").matchWinRate).toBeGreaterThan(r("random").matchWinRate + 0.5);
      });

      it("reading the rival is worth something: Reader ≥ Plan follower (same UI, no reading)", () => {
        expect(r("reader").pointWinRate).toBeGreaterThanOrEqual(r("plan-follower").pointWinRate);
        expect(r("reader").matchWinRate).toBeGreaterThanOrEqual(r("plan-follower").matchWinRate);
      });

      it("Optimal cannot solve most rallies before committing", () => {
        expect(r("optimal").forecast.finalCertain).toBeLessThan(0.5);
        expect(r("optimal").matchWinRate).toBeLessThan(1);
      });

      it("a skilled player using only the UI can beat the first opponents", () => {
        expect(r("reader").matchWinRate).toBeGreaterThan(0.6);
      });

      it("careless play loses", () => {
        expect(r("random").matchWinRate).toBeLessThan(0.2);
      });

      it("the qualitative outlook is honest (calibration)", () => {
        for (const id of ["optimal", "reader", "saver"]) {
          const c = r(id).calibration;
          expect(c.favorable.winRate).toBeGreaterThan(0.7);
          expect(c.unfavorable.winRate).toBeLessThan(0.3);
          expect(c.favorable.winRate).toBeGreaterThan(c.neutral.winRate);
          expect(c.neutral.winRate).toBeGreaterThan(c.unfavorable.winRate);
        }
      });

      it("saving energy has measurable consequences", () => {
        expect(r("saver").energy.bankedPerRally).toBeGreaterThan(r("greedy").energy.bankedPerRally + 0.25);
        expect(r("saver").matchWinRate).toBeGreaterThan(r("greedy").matchWinRate);
      });
    });
  }

  it("the two archetypes respond differently", () => {
    const [aggressor, defender] = OPPONENTS.map((o) => results[o.team.name]!.reader!);
    expect(defender!.response!.switched).toBeGreaterThan(aggressor!.response!.switched);
    expect(defender!.response!.actual.lob).toBeGreaterThan(aggressor!.response!.actual.lob + 0.15);
    const net = (s: Summary) => s.response!.actual.smash + s.response!.actual.volley;
    expect(net(aggressor!)).toBeGreaterThan(net(defender!) + 0.25);
  });

  it("no card is played every time it is drawn by the strongest profiles", () => {
    for (const opponent of OPPONENTS) {
      for (const id of ["optimal", "reader"]) {
        for (const usage of Object.values(results[opponent.team.name]![id]!.cards)) expect(usage.playRate).toBeLessThan(0.95);
      }
    }
  });
});
