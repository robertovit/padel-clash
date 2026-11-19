import { describe, expect, it } from "vitest";
import type { PointStakes } from "@/types/game";
import { STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { chooseIntent, intentWeights, type IntentContext } from "./rivalAI";

const NORMAL: PointStakes = { level: "normal", label: null, teams: [] };
const BIG: PointStakes = { level: "game", label: "Break point", teams: ["away"] };
const ctx = (patch: Partial<IntentContext> = {}): IntentContext => ({
  homeZone: "baseline",
  stakes: NORMAL,
  homeFatigue: 0,
  awayFatigue: 0,
  homeMomentum: 0,
  ...patch,
});

/** Share of the total weight that goes to a shot kind. */
function share(weights: ReturnType<typeof intentWeights>, kind: string): number {
  const total = weights.reduce((t, w) => t + w.weight, 0);
  return weights.filter((w) => w.move.kind === kind).reduce((t, w) => t + w.weight, 0) / total;
}

describe("rival intent", () => {
  it("everyone lobs more against a team crowding the net, and says why", () => {
    for (const opp of [TIDE_BREAKERS, STONE_WALL]) {
      const atNet = intentWeights(opp, ctx({ homeZone: "net" }));
      expect(share(atNet, "lob")).toBeGreaterThan(share(intentWeights(opp, ctx()), "lob"));
      expect(atNet.find((w) => w.move.kind === "lob")?.reasons).toContain("You crowd the net – the lob is open.");
    }
  });

  it("aggressors attack on big points, defenders play safe", () => {
    expect(share(intentWeights(TIDE_BREAKERS, ctx({ stakes: BIG })), "smash")).toBeGreaterThan(
      share(intentWeights(TIDE_BREAKERS, ctx()), "smash"),
    );
    expect(share(intentWeights(STONE_WALL, ctx({ stakes: BIG })), "lob")).toBeGreaterThan(
      share(intentWeights(STONE_WALL, ctx()), "lob"),
    );
  });

  it("aggressors back off when tired; defenders break momentum with lobs", () => {
    expect(share(intentWeights(TIDE_BREAKERS, ctx({ awayFatigue: 2 })), "volley")).toBeLessThan(
      share(intentWeights(TIDE_BREAKERS, ctx()), "volley"),
    );
    expect(share(intentWeights(STONE_WALL, ctx({ homeMomentum: 2 })), "lob")).toBeGreaterThan(
      share(intentWeights(STONE_WALL, ctx()), "lob"),
    );
  });

  it("the best-suited player usually hits the shot", () => {
    // Halme (power 5) vs Ferro (power 3) on smashes: 25 vs 9 weight.
    let halme = 0;
    let seed = 1;
    for (let i = 0; i < 400; i++) {
      const roll = chooseIntent(TIDE_BREAKERS, ctx({ stakes: BIG, homeZone: "net" }), seed);
      seed = roll.rngState;
      if (roll.intent.move.kind === "smash" && roll.intent.hitter === "reves") halme++;
      if (roll.intent.move.kind === "smash" && roll.intent.hitter === "drive") halme--;
    }
    expect(halme).toBeGreaterThan(0);
  });

  it("is deterministic for the same seed", () => {
    expect(chooseIntent(STONE_WALL, ctx(), 77)).toEqual(chooseIntent(STONE_WALL, ctx(), 77));
  });
});
