import { describe, expect, it } from "vitest";
import type { MatchState } from "@/types/game";
import { RALLY_CONFIG, type RallyConfig } from "@/game/rules/rallyConfig";
import { TIDE_BREAKERS } from "@/data/opponents/rivals";
import { CARDS } from "@/data/cards/cards";
import { newMatch, withRally } from "@/game/testing/fixtures";
import { explainOutcome, previewRally, rallyModifiers, resolveRally } from "./resolution";

const NO_LUCK: RallyConfig = { ...RALLY_CONFIG, varianceMax: 0 };
const move = (id: string) => TIDE_BREAKERS.moves.find((m) => m.id === id)!;

/** Controlled rally: rival Ferro (drive) plays `moveId`, home receiver Reyes (drive). */
function rally(moveId: string, patch: Partial<MatchState["rally"]> = {}, state: Partial<MatchState> = {}): MatchState {
  const m = move(moveId);
  return withRally(
    { ...newMatch(), statuses: { home: [], away: [] }, fatigue: { home: 0, away: 0 }, ...state },
    {
      intent: { move: m, hitter: "drive", reasons: [] },
      receiver: "drive",
      threat: m.pressure,
      positions: { home: "baseline", away: m.zone },
      ...patch,
    },
  );
}

const labels = (s: MatchState) => rallyModifiers(s, NO_LUCK).map((f) => `${f.team}:${f.label}:${f.amount}`);

describe("rally factors", () => {
  it("positioning: net bonus and shot matchups from config", () => {
    expect(labels(rally("lob", { positions: { home: "net", away: "baseline" } }))).toEqual(
      expect.arrayContaining(["home:Holding the net:1", "away:Lob over the net team:3"]),
    );
    expect(labels(rally("smash", { positions: { home: "baseline", away: "baseline" } }))).toEqual(
      expect.arrayContaining(["away:Glass soaks the smash:-2", "away:Rivals pushed off the net:-3"]),
    );
  });

  it("power / control / movement / defense: hitter skill vs receiver skill", () => {
    // Ferro volley uses movement 5 → +2. Reyes at the back receives with defense 5 → +2.
    expect(labels(rally("volley"))).toEqual(expect.arrayContaining(["away:FERRO movement:2", "home:REYES defense:2"]));
    // Halme's smash uses power 5; Velez receiving at the net uses movement 3 → 0 (no factor).
    const smash = labels(withRally(rally("smash", { receiver: "reves", positions: { home: "net", away: "net" } }), { intent: { move: move("smash"), hitter: "reves", reasons: [] } }));
    expect(smash).toContain("away:HALME power:2");
    expect(smash.some((l) => l.startsWith("home:VELEZ"))).toBe(false);
    // Ferro's lob uses control 3 → 0.
    expect(labels(rally("lob")).some((l) => l.startsWith("away:FERRO"))).toBe(false);
  });

  it("card types bring in the team's best finisher (power) and placer (control) once", () => {
    const withCards = withRally(rally("drive"), {
      played: [
        { uid: "a", def: CARDS.bandeja },
        { uid: "b", def: CARDS.vibora },
        { uid: "c", def: CARDS.globo },
      ],
    });
    const l = labels(withCards);
    expect(l.filter((x) => x === "home:VELEZ power:2")).toHaveLength(1);
    expect(l).toContain("home:REYES control:1");
    // Defense cards have no attribute bonus.
    expect(labels(withRally(rally("drive"), { played: [{ uid: "d", def: CARDS.wallRebound }] })).some((x) => x.includes("power") || x.includes("control"))).toBe(false);
  });

  it("stamina raises how much fatigue a team can carry", () => {
    // Both teams average stamina 3.5 → 4 → grace 1 + 1 = 2.
    const tired = rally("drive", {}, { fatigue: { home: 4, away: 3 } });
    expect(labels(tired)).toEqual(expect.arrayContaining(["home:Fatigue:-2", "away:Rival fatigue:-1"]));
    expect(labels(rally("drive", {}, { fatigue: { home: 2, away: 2 } })).some((l) => l.includes("atigue"))).toBe(false);
  });

  it("mental: composure only counts on big points", () => {
    const big = rally("drive", { stakes: { level: "game", label: "Game point", teams: ["home"] } });
    // Home mental (4+3)/2 → 4: +1. Rivals (3+2)/2 → 3: 0.
    expect(labels(big)).toContain("home:Composure:1");
    expect(labels(big).some((l) => l.startsWith("away:Rival composure"))).toBe(false);
    expect(labels(rally("drive")).some((l) => l.includes("omposure"))).toBe(false);
  });

  it("statuses: exposed, momentum and guard", () => {
    const s = rally(
      "drive",
      { guard: 4 },
      { statuses: { home: [{ id: "momentum", stacks: 2 }], away: [{ id: "exposed", stacks: 1 }] } },
    );
    expect(labels(s)).toEqual(expect.arrayContaining(["home:Momentum:2", "home:Rivals exposed:2", "away:Your guard:-4"]));
  });

  it("the formula is configurable", () => {
    const s = rally("drive", { positions: { home: "net", away: "baseline" } });
    const bigNet = { ...NO_LUCK, netBonus: 10 };
    expect(previewRally(s, bigNet).home - previewRally(s, NO_LUCK).home).toBe(9);
  });
});

describe("resolution", () => {
  it("totals = base + modifiers + roll, and the higher total wins", () => {
    const s = rally("drive", { pressure: 12 });
    const { result } = resolveRally(s, NO_LUCK);
    const preview = previewRally(s, NO_LUCK);
    expect(result.home.total).toBe(preview.home);
    expect(result.away.total).toBe(preview.away);
    expect(result.winner).toBe(result.home.total > result.away.total ? "home" : "away");
    expect(result.home.variance).toBe(0);
    expect(result.factors.find((f) => f.label === "Card pressure")?.amount).toBe(12);
  });

  it("is deterministic for the same state and seed", () => {
    const s = rally("smash", { pressure: 6 });
    expect(resolveRally(s)).toEqual(resolveRally(s));
  });

  it("rolls stay within the configured range", () => {
    for (let seed = 1; seed < 200; seed++) {
      const { result } = resolveRally({ ...rally("drive"), rngState: seed });
      expect(result.home.variance).toBeGreaterThanOrEqual(0);
      expect(result.home.variance).toBeLessThanOrEqual(RALLY_CONFIG.varianceMax);
      expect(result.away.variance).toBeLessThanOrEqual(RALLY_CONFIG.varianceMax);
    }
  });

  it("explains a win from the factors that helped", () => {
    const s = rally(
      "volley",
      { pressure: 10, positions: { home: "net", away: "net" } },
      { statuses: { home: [], away: [{ id: "exposed", stacks: 1 }] } },
    );
    const { result } = resolveRally(s, NO_LUCK);
    expect(result.winner).toBe("home");
    expect(result.explanation).toBe(
      "Your team won the point because you generated 10 pressure, you exploited the rivals' exposed position and you met their volley at the net.",
    );
  });

  it("explains a loss from the rival side", () => {
    const { result } = resolveRally(rally("smash", { positions: { home: "net", away: "net" }, receiver: "reves" }), NO_LUCK);
    expect(result.winner).toBe("away");
    expect(result.explanation).toMatch(/^The rivals won the point because their overhead smash carried 13 threat/);
  });

  it("flags points decided by the random rolls", () => {
    // Find a seed where the flat totals favour the rivals but the rolls flip it.
    // Flat totals 9 vs 8 – close enough for the 0..3 rolls to flip it.
    const s = rally("drive", { pressure: 7 });
    const flat = previewRally(s);
    expect(Math.abs(flat.home - flat.away)).toBeLessThanOrEqual(RALLY_CONFIG.varianceMax);
    const flips = Array.from({ length: 300 }, (_, i) => resolveRally({ ...s, rngState: i }).result).filter(
      (r) => r.decidedByLuck,
    );
    expect(flips.length).toBeGreaterThan(0);
    expect(flips[0]?.explanation).toContain("lucky bounce");
  });

  it("explainOutcome joins up to three reasons", () => {
    const f = (amount: number, reason: string) => ({ team: "home" as const, label: reason, amount, reason });
    expect(explainOutcome("home", [f(1, "a"), f(5, "b"), f(3, "c"), f(2, "d")], false)).toBe(
      "Your team won the point because b, c and d.",
    );
  });
});
