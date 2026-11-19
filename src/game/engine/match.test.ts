import { describe, expect, it } from "vitest";
import { canPlayCard, endRally, nextRally, playCard } from "./match";
import type { MatchState } from "@/types/game";
import { BASE_ENERGY, ENERGY_BANK_MAX, HAND_SIZE, MIN_ENERGY } from "@/game/rules/energy";
import { rallyModifiers } from "@/game/systems/resolution";
import { RALLY_CONFIG } from "@/game/rules/rallyConfig";
import { getStacks } from "@/game/rules/statuses";
import { STARTER_DECK } from "@/data/cards/starterDeck";
import { newMatch, totalCards, withHand, withRally } from "@/game/testing/fixtures";

describe("rally phases", () => {
  it("a new match starts rally 1 in planning with a full hand and energy", () => {
    const m = newMatch();
    expect(m.rally).toMatchObject({ number: 1, phase: "planning", turn: "home", pressure: 0, guard: 0, outcome: null });
    expect(m.rally.threat).toBe(m.rally.intent.move.pressure);
    expect(m.deck.hand).toHaveLength(HAND_SIZE);
    expect(m.energy).toEqual({ current: BASE_ENERGY, max: BASE_ENERGY, banked: 0, borrowed: 0 });
    expect(m.rally.log.map((e) => e.kind)).toEqual(["start"]);
    expect(totalCards(m)).toBe(STARTER_DECK.length);
  });

  it("endRally resolves the point and keeps the rally on the table", () => {
    const m = newMatch();
    const { state, result } = endRally(m);
    expect(result).not.toBeNull();
    expect(state.rally).toMatchObject({ number: 1, phase: "resolved", turn: null, outcome: result });
    expect(state.score.points.home + state.score.points.away).toBe(1);
    expect(state.history).toEqual([result]);
    expect(state.rally.log.at(-1)).toMatchObject({ kind: "resolve", text: result?.explanation });
  });

  it("no cards and no second resolution after the rally has resolved", () => {
    const resolved = endRally(withHand(newMatch(), "bandeja")).state;
    expect(canPlayCard(resolved, "t-0")).toEqual({ ok: false, reason: "The rally is over – start the next one." });
    expect(playCard(resolved, "t-0")).toBe(resolved);
    expect(endRally(resolved)).toEqual({ state: resolved, result: null });
  });

  it("nextRally only works once the rally is resolved", () => {
    const m = newMatch();
    expect(nextRally(m)).toBe(m);
  });

  it("nextRally resets the per-rally values and deals a new hand", () => {
    let m = withHand(newMatch(), "vibora", "bandeja");
    m = { ...m, statuses: { ...m.statuses, home: [{ id: "focus", stacks: 1 }] } };
    m = playCard(playCard(m, "t-0"), "t-1");
    const resolved = endRally(m).state;
    const next = nextRally(resolved);
    expect(next.rally).toMatchObject({ number: 2, phase: "planning", turn: "home", pressure: 0, guard: 0, played: [], outcome: null });
    expect(next.rally.log.map((e) => e.kind)).toEqual(["start"]);
    expect(next.deck.hand).toHaveLength(HAND_SIZE);
    expect(next.energy.current).toBe(next.energy.max + next.energy.banked);
    expect(next.energy.banked).toBe(1); // Focus saved one energy, which banks
    expect(getStacks(next.statuses.away, "exposed")).toBe(0);
    // Focus was spent by the Víbora; exposed cleared at resolution.
    expect(getStacks(next.statuses.home, "focus")).toBe(0);
    expect(next.rally.plan).toEqual(next.rally.intent);
    expect(next.rally.receiverSwapped).toBe(false);
    // Played cards and the leftover hand went to the discard pile.
    expect(next.deck.discard.map((c) => c.uid)).toEqual(expect.arrayContaining(["t-0", "t-1"]));
  });

  it("the serving team starts at the net", () => {
    const m = newMatch();
    expect(m.score.server).toBe("home");
    expect(m.rally.positions.home).toBe("net");
  });

  it("stops when the match is won", () => {
    let m = newMatch(3);
    for (let i = 0; i < 500 && !m.score.winner; i++) m = nextRally(endRally(m).state);
    expect(m.score.winner).not.toBeNull();
    expect(m.rally.phase).toBe("resolved");
    expect(nextRally(m)).toBe(m);
    expect(endRally(m).result).toBeNull();
  });

  it("logs every card play with its effects", () => {
    const m = playCard(withHand(newMatch(), "vibora"), "t-0");
    expect(m.rally.log.at(-1)).toMatchObject({ kind: "card", text: "Víbora: +4 Pressure, +1 Exposed." });
  });
});

describe("energy", () => {
  it("spends the card cost", () => {
    const m = playCard(withHand(newMatch(), "vibora"), "t-0");
    expect(m.energy.current).toBe(BASE_ENERGY - 2);
  });

  it("refuses unaffordable cards and never goes below zero", () => {
    let m = withHand(newMatch(), "bandeja", "bandeja", "bandeja", "poach");
    m = playCard(playCard(playCard(m, "t-0"), "t-1"), "t-2");
    expect(m.energy.current).toBe(0);
    expect(canPlayCard(m, "t-3")).toEqual({ ok: false, reason: "Not enough energy." });
    expect(playCard(m, "t-3")).toBe(m);
    expect(m.energy.current).toBeGreaterThanOrEqual(0);
  });

  it("zero-cost cards can be played with no energy left", () => {
    const m = { ...withHand(newMatch(), "splitStep"), energy: { current: 0, max: 3, banked: 0, borrowed: 0 } };
    expect(playCard(m, "t-0").energy.current).toBe(0);
  });

  it("Focus discounts the next card and is then used up", () => {
    let m = withHand(newMatch(), "vibora");
    m = { ...m, statuses: { ...m.statuses, home: [{ id: "focus", stacks: 1 }] } };
    m = playCard(m, "t-0");
    expect(m.energy.current).toBe(BASE_ENERGY - 1);
    expect(getStacks(m.statuses.home, "focus")).toBe(0);
  });

  it("energy gains may exceed the rally maximum", () => {
    const m = playCard(withHand(newMatch(), "secondWind"), "t-0");
    expect(m.energy.current).toBe(BASE_ENERGY + 2);
  });

  it("fatigue lowers next rally's energy and recovers over time", () => {
    let m = withHand(newMatch(), "porTres");
    m = playCard(m, "t-0");
    expect(m.fatigue.home).toBe(1);
    m = nextRally(endRally(m).state);
    expect(m.energy.max).toBe(BASE_ENERGY - 1);
    expect(m.fatigue.home).toBe(0);
    m = nextRally(endRally(m).state);
    expect(m.energy.max).toBe(BASE_ENERGY);
  });

  it("never drops below the minimum even when exhausted", () => {
    const m = nextRally(endRally({ ...newMatch(), fatigue: { home: RALLY_CONFIG.maxFatigue, away: 0 } }).state);
    expect(m.energy.max).toBe(MIN_ENERGY);
  });
});

describe("whole match", () => {
  it("plays to a winner without losing cards or going negative", () => {
    let m = newMatch(9);
    for (let i = 0; i < 2000 && !m.score.winner; i++) {
      const playable = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
      if (m.rally.phase === "resolved") m = nextRally(m);
      else if (playable) m = playCard(m, playable.uid);
      else m = endRally(m).state;
      expect(m.energy.current).toBeGreaterThanOrEqual(0);
      expect(totalCards(m)).toBe(STARTER_DECK.length);
    }
    expect(m.score.winner).not.toBeNull();
  });

  it("withRally helper keeps phase intact", () => {
    expect(withRally(newMatch(), { pressure: 5 }).rally.phase).toBe("planning");
  });
});

describe("energy bank", () => {
  it("unspent energy carries into the next rally, capped", () => {
    let m = withHand(newMatch(), "bandeja");
    m = playCard(m, "t-0"); // 2 left
    m = nextRally(endRally(m).state);
    expect(m.energy).toEqual({ current: BASE_ENERGY + 2, max: BASE_ENERGY, banked: 2, borrowed: 0 });
    // Nothing spent: 5 left, but only ENERGY_BANK_MAX carries.
    m = nextRally(endRally(m).state);
    expect(m.energy.banked).toBe(ENERGY_BANK_MAX);
  });

  it("fatigue lowers the fresh energy, not the bank", () => {
    let m = { ...withHand(newMatch(), "secondWind"), energy: { current: 3, max: 3, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0"); // 5 energy, 1 fatigue
    m = nextRally(endRally(m).state);
    expect(m.energy).toEqual({ current: BASE_ENERGY - 1 + ENERGY_BANK_MAX, max: BASE_ENERGY - 1, banked: ENERGY_BANK_MAX, borrowed: 0 });
  });
});

describe("big points", () => {
  /** Score the home team to 40–0 so the next rally is a game point. */
  function toGamePoint(): MatchState {
    let m = newMatch();
    for (let i = 0; i < 3; i++) {
      m = { ...m, rally: { ...m.rally, pressure: 99 } };
      m = nextRally(endRally(m).state);
    }
    return m;
  }

  it("the rally knows what the point is worth", () => {
    expect(newMatch().rally.stakes.level).toBe("normal");
    expect(toGamePoint().rally.stakes).toMatchObject({ level: "game", label: "Game point" });
    expect(toGamePoint().rally.log[0]?.text).toMatch(/^Game point! /);
  });

  it("rivals raise their level and the winner gains extra momentum", () => {
    const m = { ...toGamePoint(), statuses: { home: [], away: [] } };
    expect(rallyModifiers(m)).toContainEqual(expect.objectContaining({ team: "away", label: "Game point", amount: RALLY_CONFIG.bigPoint.rivalThreat }));
    const won = endRally({ ...m, rally: { ...m.rally, pressure: 99 } }).state;
    expect(getStacks(won.statuses.home, "momentum")).toBe(RALLY_CONFIG.bigPoint.momentumGain);
  });
});
