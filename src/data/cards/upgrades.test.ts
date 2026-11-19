import { describe, expect, it } from "vitest";
import type { CardDefinition, MatchState } from "@/types/game";
import { playCard } from "@/game/engine/match";
import { getStacks } from "@/game/rules/statuses";
import { newMatch, withRally } from "@/game/testing/fixtures";
import { CARDS, type CardId } from "./cards";
import { UPGRADES, baseId, canUpgrade, cardDef, isDeckCardId, upgradedId } from "./upgrades";
import { buildDeck } from "./starterDeck";

/** What a card does from a neutral board (home at the baseline, rivals at the net, Guard 1, a rival lob). */
function effect(def: CardDefinition) {
  const base = withRally(newMatch(), { positions: { home: "baseline", away: "net" }, guard: 1 });
  const m: MatchState = {
    ...base,
    deck: { ...base.deck, hand: [{ uid: "x", def }] },
    energy: { current: 10, max: 10, banked: 0, borrowed: 0 },
    fatigue: { home: 2, away: 0 },
    statuses: { home: [], away: [{ id: "momentum", stacks: 2 }] },
  };
  const after = playCard(m, "x");
  const answer = def.effects.find((e) => e.kind === "answer");
  return {
    pressure: after.rally.pressure,
    guard: after.rally.guard,
    energy: after.energy.current + def.cost,
    hand: after.deck.hand.length,
    homeFatigue: -after.fatigue.home,
    awayFatigue: after.fatigue.away,
    exposed: getStacks(after.statuses.away, "exposed"),
    focus: getStacks(after.statuses.home, "focus"),
    answer: answer?.kind === "answer" ? (answer.pressure ?? 0) + (answer.guard ?? 0) : 0,
    cheaper: -def.cost,
  };
}

describe("trained cards", () => {
  it("every library card has exactly one upgrade, same shot (type, role), named with a +", () => {
    for (const id of Object.keys(CARDS) as CardId[]) {
      const up = UPGRADES[upgradedId(id)];
      expect(up.id).toBe(`${id}+`);
      expect(up.name).toBe(`${CARDS[id].name}+`);
      expect(up.type).toBe(CARDS[id].type);
      expect(up.role).toBe(CARDS[id].role);
      // A cheaper card keeps its text; otherwise the rules text changes.
      expect(up.description !== CARDS[id].description || up.cost < CARDS[id].cost, id).toBe(true);
      expect(canUpgrade(up.id)).toBe(false);
    }
  });

  it("is never worse on any measure and strictly better on at least one", () => {
    for (const id of Object.keys(CARDS) as CardId[]) {
      const before = effect(CARDS[id]);
      const after = effect(UPGRADES[upgradedId(id)]);
      const keys = Object.keys(before) as (keyof typeof before)[];
      for (const k of keys) expect(after[k], `${id}: ${k}`).toBeGreaterThanOrEqual(before[k]);
      expect(keys.some((k) => after[k] > before[k]), `${id} improves something`).toBe(true);
    }
  });

  it("deck ids resolve to library or trained definitions", () => {
    expect(isDeckCardId("bandeja+")).toBe(true);
    expect(isDeckCardId("bandeja++")).toBe(false);
    expect(isDeckCardId("nope")).toBe(false);
    expect(cardDef("bandeja+").name).toBe("Bandeja+");
    expect(baseId("bandeja+")).toBe("bandeja");
    expect(buildDeck(["bandeja", "bandeja+"]).map((c) => c.def.id)).toEqual(["bandeja", "bandeja+"]);
  });
});
