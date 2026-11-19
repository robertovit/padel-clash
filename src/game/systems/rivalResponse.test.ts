import { describe, expect, it } from "vitest";
import type { MatchState, OpponentProfile } from "@/types/game";
import { endRally, nextRally, playCard } from "@/game/engine/match";
import { RESPONSE_CONFIG } from "@/game/rules/responseConfig";
import { STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";
import { drawResponse, responseDistribution, withRivalShot } from "./rivalResponse";
import { rallyModifiers } from "./resolution";
import { tacticalOutlook } from "./outlook";

/** Rally vs `opponent` whose shown plan is a smash from the net. */
function vs(opponent: OpponentProfile, homeZone: "net" | "baseline" = "baseline"): MatchState {
  const m = newMatch(3);
  const plan = opponent.moves.find((x) => x.kind === "smash")!;
  const intent = { move: plan, hitter: "reves" as const, reasons: [] };
  return withRally(
    { ...m, opponent, statuses: { home: [], away: [] }, fatigue: { home: 0, away: 0 } },
    { plan: intent, intent, threat: plan.pressure, positions: { home: homeZone, away: "net" }, stakes: { level: "normal", label: null, teams: [] } },
  );
}
const p = (s: MatchState, kind: string) => responseDistribution(s).find((o) => o.move.kind === kind)!.probability;
const move = (o: OpponentProfile, kind: string) => o.moves.find((m) => m.kind === kind)!;

describe("rival response distribution", () => {
  it("sums to 1 and keeps at least the archetype's stick chance on the plan", () => {
    for (const opp of [TIDE_BREAKERS, STONE_WALL]) {
      for (const zone of ["net", "baseline"] as const) {
        const dist = responseDistribution(vs(opp, zone));
        expect(dist.reduce((t, o) => t + o.probability, 0)).toBeCloseTo(1, 9);
        expect(p(vs(opp, zone), "smash")).toBeGreaterThanOrEqual(RESPONSE_CONFIG.archetypes[opp.archetype].stick);
      }
    }
  });

  it("Defender lobs a team crowding the net; Aggressor only sometimes", () => {
    const jump = (opp: OpponentProfile) => p(vs(opp, "net"), "lob") - p(vs(opp, "baseline"), "lob");
    expect(p(vs(STONE_WALL, "net"), "lob")).toBeGreaterThan(0.3);
    expect(jump(STONE_WALL)).toBeGreaterThan(jump(TIDE_BREAKERS));
    expect(jump(TIDE_BREAKERS)).toBeGreaterThan(0);
  });

  it("Defender steps in to volley when you stay deep", () => {
    expect(p(vs(STONE_WALL, "baseline"), "volley")).toBeGreaterThan(p(vs(STONE_WALL, "net"), "volley"));
  });

  it("Aggressor exploits fatigue and big points", () => {
    const tired = { ...vs(TIDE_BREAKERS), fatigue: { home: 2, away: 0 } };
    expect(p(tired, "volley")).toBeGreaterThan(p(vs(TIDE_BREAKERS), "volley"));
    const big = withRally(vs(TIDE_BREAKERS), { stakes: { level: "game", label: "Break point", teams: ["away"] } });
    expect(p(big, "smash")).toBeGreaterThan(p(vs(TIDE_BREAKERS), "smash"));
  });

  it("Defender absorbs an aggressive commit with safe shots", () => {
    let m = { ...withHand(vs(STONE_WALL), "vibora", "poach"), energy: { current: 5, max: 5, banked: 0, borrowed: 0 } };
    m = playCard(playCard(m, "t-0"), "t-1");
    const safe = (s: MatchState) => p(s, "lob") + p(s, "drive");
    expect(safe(m)).toBeGreaterThan(safe(vs(STONE_WALL)));
  });

  it("is not omniscient: exact numbers do not change the response, only visible signals do", () => {
    const low = withRally(vs(STONE_WALL), { pressure: 1, threat: 5 });
    const high = withRally(vs(STONE_WALL), { pressure: 40, threat: 30 });
    expect(responseDistribution(low)).toEqual(responseDistribution(high));
  });

  it("pushing rivals to the baseline takes their net shots away", () => {
    const pushed = withRally(vs(TIDE_BREAKERS), { positions: { home: "net", away: "baseline" } });
    expect(p(pushed, "volley")).toBeLessThan(p(vs(TIDE_BREAKERS, "net"), "volley"));
  });

  it("draws are reproducible and follow the distribution", () => {
    const s = vs(STONE_WALL, "net");
    expect(drawResponse(s)).toEqual(drawResponse(s));
    const counts = new Map<string, number>();
    let rng = 1;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const r = drawResponse({ ...s, rngState: rng });
      rng = r.rngState;
      counts.set(r.option.move.kind, (counts.get(r.option.move.kind) ?? 0) + 1);
    }
    for (const o of responseDistribution(s)) expect((counts.get(o.move.kind) ?? 0) / N).toBeCloseTo(o.probability, 1);
  });
});

describe("resolution against the response", () => {
  it("endRally records the plan, the actual shot and whether they switched", () => {
    let switches = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const m = withRally({ ...vs(STONE_WALL, "net"), rngState: seed }, {});
      const { state, result } = endRally(m);
      expect(result!.response.plan).toBe("smash");
      expect(state.rally.plan.move.kind).toBe("smash");
      expect(state.rally.intent.move.kind).toBe(result!.response.actual);
      expect(result!.response.switched).toBe(result!.response.actual !== "smash");
      if (result!.response.switched) {
        switches++;
        expect(result!.explanation).toMatch(/^They switched from the counter smash to/);
      }
    }
    expect(switches).toBeGreaterThan(0);
  });

  it("answers pay off only against the shot they answer", () => {
    let m = { ...withHand(vs(STONE_WALL, "net"), "bandeja", "wallRebound", "chiquita"), energy: { current: 9, max: 9, banked: 0, borrowed: 0 } };
    m = playCard(playCard(playCard(m, "t-0"), "t-1"), "t-2");
    const facing = (kind: string) => rallyModifiers(withRivalShot(m, move(STONE_WALL, kind), "drive")).map((f) => `${f.label}:${f.amount}`);
    expect(facing("lob")).toContain("Bandeja answers:4");
    expect(facing("smash")).toContain("Off the Glass reads it:-3");
    expect(facing("volley")).toContain("Chiquita answers:3");
    expect(facing("drive").filter((f) => f.startsWith("Bandeja") || f.startsWith("Chiquita"))).toEqual([]);
  });

  it("Split Step answers any switch away from the plan", () => {
    let m = { ...withHand(vs(STONE_WALL), "splitStep"), energy: { current: 3, max: 3, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0");
    const labels = (kind: string) => rallyModifiers(withRivalShot(m, move(STONE_WALL, kind), "drive")).map((f) => f.label);
    expect(labels("smash")).not.toContain("Split Step reads it");
    expect(labels("lob")).toContain("Split Step reads it");
  });

  it("¡Mía! sends the ball to the partner, whatever shot comes", () => {
    let m = { ...withHand(vs(STONE_WALL), "callIt"), energy: { current: 3, max: 3, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0");
    expect(withRivalShot(m, move(STONE_WALL, "lob"), "drive").rally.receiver).toBe("reves");
    expect(withRivalShot(m, move(STONE_WALL, "lob"), "reves").rally.receiver).toBe("drive");
  });

  it("Second Wind energy cannot be banked", () => {
    let m = { ...withHand(newMatch(), "secondWind"), energy: { current: 3, max: 3, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0"); // 5 energy, 2 of it temporary
    m = nextRally(endRally(m).state);
    expect(m.energy.banked).toBe(2); // only the 3 own energy could bank (cap 2), not the borrowed 2
    let spent = { ...withHand(newMatch(), "secondWind", "porTres"), energy: { current: 3, max: 3, banked: 0, borrowed: 0 } };
    spent = playCard(playCard(spent, "t-0"), "t-1"); // 5 − 3 = 2 left, all of it borrowed
    expect(nextRally(endRally(spent).state).energy.banked).toBe(0);
  });
});

describe("tactical outlook", () => {
  it("speaks in words and stays consistent with the exact numbers", () => {
    const o = tacticalOutlook(vs(STONE_WALL, "net"));
    expect(o.rows.reduce((t, r) => t + r.probability, 0)).toBeCloseTo(1, 9);
    expect(["favorable", "neutral", "unfavorable"]).toContain(o.band);
    for (const r of o.rows) {
      expect(["likely", "possible", "unlikely"]).toContain(r.likelihood);
      expect(["covered", "contested", "exposed"]).toContain(r.coverage);
    }
    expect(o.winChance).toBeCloseTo(o.rows.reduce((t, r) => t + r.probability * r.winChance, 0), 9);
    // Most likely first.
    expect(o.rows.map((r) => r.probability)).toEqual([...o.rows.map((r) => r.probability)].sort((a, b) => b - a));
  });
});
