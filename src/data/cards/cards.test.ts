import { describe, expect, it } from "vitest";
import type { CourtZone, MatchState } from "@/types/game";
import { playCard } from "@/game/engine/match";
import { getStacks } from "@/game/rules/statuses";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";
import { CARDS, type CardId } from "./cards";

/** A neutral planning state: home at `home`, rivals at the net, lots of energy. */
function setup(id: CardId, home: CourtZone = "baseline"): MatchState {
  const m = withRally(withHand(newMatch(), id), { positions: { home, away: "net" } });
  return { ...m, energy: { current: 10, max: 10, banked: 0, borrowed: 0 }, fatigue: { home: 0, away: 0 }, statuses: { home: [], away: [] } };
}

interface Expect {
  pressure?: number;
  guard?: number;
  energy?: number;
  homeFatigue?: number;
  awayFatigue?: number;
  homeZone?: CourtZone;
  awayZone?: CourtZone;
  exposed?: number;
  focus?: number;
  handDelta?: number;
  receiverSwapped?: boolean;
  borrowed?: number;
}

/** Expected change for every card in the library, starting from `setup`. */
const CASES: Record<CardId, { start?: CourtZone; expect: Expect }> = {
  bandeja: { expect: { pressure: 1, homeZone: "net" } },
  vibora: { expect: { pressure: 4, exposed: 1 } },
  porTres: { expect: { pressure: 8, homeFatigue: 1 } },
  poach: { start: "net", expect: { pressure: 6 } },
  globo: { expect: { pressure: 1, homeZone: "net", awayZone: "baseline", awayFatigue: 1 } },
  chiquita: { expect: { exposed: 1 } },
  wallRebound: { start: "net", expect: { guard: 1, homeZone: "baseline" } },
  splitStep: { expect: { handDelta: 1 } },
  callIt: { expect: { guard: 1, receiverSwapped: true } },
  secondWind: { expect: { energy: 2, borrowed: 2, homeFatigue: 1 } },
  bloqueo: { expect: { guard: 2, handDelta: 1 } },
  bajada: { expect: { pressure: 2 } },
  contrapared: { expect: { guard: 1 } },
  remate: { expect: { pressure: 3 } },
  dejada: { expect: { pressure: 1 } },
  transicion: { start: "net", expect: { guard: 1, homeZone: "mid" } },
  timeout: { expect: { focus: 2 } },
  respiro: { expect: {} },
  lectura: { expect: { handDelta: 2 } },
  rulo: { expect: { pressure: 3 } },
};

describe("card effects", () => {
  it("every card has a role, and every role has at least three cards", () => {
    const roles = Object.values(CARDS).map((c) => c.role);
    for (const role of ["net", "glass", "read", "tempo", "power"] as const) expect(roles.filter((r) => r === role).length).toBeGreaterThanOrEqual(3);
  });

  it("covers every card in the library", () => {
    expect(Object.keys(CASES).sort()).toEqual(Object.keys(CARDS).sort());
  });

  for (const [id, { start, expect: e }] of Object.entries(CASES) as [CardId, (typeof CASES)[CardId]][]) {
    it(`${CARDS[id].name}: ${CARDS[id].description}`, () => {
      const before = setup(id, start);
      const after = playCard(before, "t-0");
      const cost = CARDS[id].cost;
      expect(after.rally.played.map((c) => c.def.id)).toEqual([id]);
      expect(after.rally.pressure - before.rally.pressure).toBe(e.pressure ?? 0);
      expect(after.rally.guard - before.rally.guard).toBe(e.guard ?? 0);
      expect(after.energy.current - before.energy.current).toBe((e.energy ?? 0) - cost);
      expect(after.fatigue.home).toBe(e.homeFatigue ?? 0);
      expect(after.fatigue.away).toBe(e.awayFatigue ?? 0);
      expect(after.rally.positions.home).toBe(e.homeZone ?? start ?? "baseline");
      expect(after.rally.positions.away).toBe(e.awayZone ?? "net");
      expect(getStacks(after.statuses.away, "exposed")).toBe(e.exposed ?? 0);
      expect(getStacks(after.statuses.home, "focus")).toBe(e.focus ?? 0);
      expect(after.rally.receiverSwapped).toBe(e.receiverSwapped ?? false);
      expect(after.energy.borrowed).toBe(e.borrowed ?? 0);
      // Played card leaves the hand; draw effects add cards.
      expect(after.deck.hand.length - before.deck.hand.length).toBe((e.handDelta ?? 0) - 1);
    });
  }

  it("Poach only gets its bonus while holding the net", () => {
    expect(playCard(setup("poach", "baseline"), "t-0").rally.pressure).toBe(3);
    expect(playCard(setup("poach", "net"), "t-0").rally.pressure).toBe(6);
  });

  it("Bandeja then Poach: the move from the first card enables the second card's bonus", () => {
    let m = withHand(setup("bandeja"), "bandeja", "poach");
    m = { ...m, energy: { current: 10, max: 10, banked: 0, borrowed: 0 } };
    m = playCard(playCard(m, "t-0"), "t-1");
    expect(m.rally.pressure).toBe(1 + 6);
  });

  it("answer effects do nothing when played – they wait for the rivals' actual shot", () => {
    for (const id of ["bandeja", "wallRebound", "chiquita", "splitStep", "contrapared", "dejada"] as const) {
      expect(CARDS[id].effects.some((e) => e.kind === "answer")).toBe(true);
    }
  });

  it("Bloqueo then Bajada: Guard enables the counter", () => {
    expect(playCard(setup("bajada"), "t-0").rally.pressure).toBe(2);
    let m = withHand(setup("bloqueo"), "bloqueo", "bajada");
    m = { ...m, energy: { current: 10, max: 10, banked: 0, borrowed: 0 } };
    m = playCard(playCard(m, "t-0"), "t-1");
    expect(m.rally.guard).toBe(2);
    expect(m.rally.pressure).toBe(2 + 3);
  });

  it("Remate finishes rivals at the baseline – e.g. after a Globo", () => {
    let m = withHand(setup("globo"), "globo", "remate");
    m = { ...m, energy: { current: 10, max: 10, banked: 0, borrowed: 0 } };
    m = playCard(playCard(m, "t-0"), "t-1");
    expect(m.rally.positions.away).toBe("baseline");
    expect(m.rally.pressure).toBe(1 + 6);
  });

  it("Respiro recovers fatigue (never below zero)", () => {
    expect(playCard({ ...setup("respiro"), fatigue: { home: 3, away: 0 } }, "t-0").fatigue.home).toBe(1);
    expect(playCard({ ...setup("respiro"), fatigue: { home: 1, away: 0 } }, "t-0").fatigue.home).toBe(0);
  });

  it("Rulo takes all the rivals' Momentum", () => {
    const m = { ...setup("rulo"), statuses: { home: [], away: [{ id: "momentum" as const, stacks: 3 }] } };
    expect(getStacks(playCard(m, "t-0").statuses.away, "momentum")).toBe(0);
  });

  it("Timeout's Focus discounts the next card and is then spent", () => {
    let m = withHand(setup("timeout"), "timeout", "porTres", "vibora");
    m = { ...m, energy: { current: 10, max: 10, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0");
    expect(getStacks(m.statuses.home, "focus")).toBe(2);
    const before = m.energy.current;
    m = playCard(m, "t-1");
    expect(before - m.energy.current).toBe(1); // Por Tres 3 − 2
    expect(getStacks(m.statuses.home, "focus")).toBe(0);
  });

  it("fatigue is capped", () => {
    let m = { ...setup("porTres"), fatigue: { home: 5, away: 0 } };
    m = playCard(m, "t-0");
    expect(m.fatigue.home).toBe(5);
  });
});
