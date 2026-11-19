import { describe, expect, it } from "vitest";
import { endRally } from "@/game";
import { CARDS } from "@/data/cards/cards";
import { STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { newMatch } from "@/game/testing/fixtures";
import { GREEDY, saver } from "../strategies";
import { CURRENT_MODEL } from "../models";
import { runMatch } from "../runner";
import { momentumSummary } from "../metrics";
import { MOMENTUM_VARIANTS, shiftThreat } from "./momentum";
import { coverageAdvice, lossLesson } from "./coaching";
import { FACE_VALUE, UI_GREEDY, faceValue } from "./learning";

const variant = (id: string) => MOMENTUM_VARIANTS.find((m) => m.id === id)!;

describe("momentum experiments", () => {
  it("resolve the rally exactly like production; only the stacks carried forward differ", () => {
    const m = newMatch(9);
    for (const model of MOMENTUM_VARIANTS) {
      const a = model.resolve(m);
      const b = CURRENT_MODEL.resolve(m);
      expect(a.result).toEqual(b.result);
      expect(a.state.score).toEqual(b.state.score);
    }
  });

  it("each variant does what it says", () => {
    const off = runMatch(GREEDY, STONE_WALL, 4, variant("mom-off"));
    expect(off.rallies.every((r) => r.momentumStart.home === 0 && r.momentumStart.away === 0 && !r.decidedByMomentum)).toBe(true);
    const cap = runMatch(GREEDY, TIDE_BREAKERS, 4, variant("mom-cap2"));
    expect(Math.max(...cap.rallies.map((r) => Math.max(r.momentumStart.home, r.momentumStart.away)))).toBeLessThanOrEqual(2);
    // Keep-half / decay: the loser can keep stacks, which production never allows.
    const kept = (id: string) =>
      runMatch(saver(), TIDE_BREAKERS, 4, variant(id)).rallies.some((r) => r.momentumStart.home > 0 && r.momentumStart.away > 0);
    expect(kept("mom-decay")).toBe(true);
    const prod = runMatch(saver(), TIDE_BREAKERS, 4);
    expect(prod.rallies.some((r) => r.momentumStart.home > 0 && r.momentumStart.away > 0)).toBe(false);
  });

  it("are reproducible", () => {
    const run = () => momentumSummary([runMatch(GREEDY, TIDE_BREAKERS, 11, variant("mom-half"))]);
    expect(run()).toEqual(run());
  });

  it("momentum summary shares add up", () => {
    const s = momentumSummary([runMatch(GREEDY, STONE_WALL, 2), runMatch(GREEDY, STONE_WALL, 3)]);
    expect(s.homeStacks.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(s.awayStacks.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(s.decidedForHome + s.decidedForAway).toBeCloseTo(s.decided, 9);
  });

  it("threat shift only changes threat", () => {
    const easy = shiftThreat(TIDE_BREAKERS, -1);
    expect(easy.moves.map((m) => m.pressure)).toEqual(TIDE_BREAKERS.moves.map((m) => m.pressure - 1));
    expect(easy.tendencies).toEqual(TIDE_BREAKERS.tendencies);
  });
});

describe("prototype feedback", () => {
  it("speaks in words: no numbers, no percentages", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const m = { ...newMatch(seed), opponent: seed % 2 ? TIDE_BREAKERS : STONE_WALL };
      const advice = coverageAdvice(m);
      if (advice) expect(advice.text).not.toMatch(/[0-9%]/);
      const { result } = endRally(m);
      const lesson = lossLesson(m, result!);
      if (lesson) expect(lesson.text).not.toMatch(/[0-9%]/);
      if (result!.winner === "home") expect(lesson).toBeNull();
    }
  });

  it("only names cards that really improve the coverage word", () => {
    let named = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const advice = coverageAdvice(newMatch(seed));
      for (const name of advice?.cards ?? []) {
        named++;
        expect(Object.values(CARDS).some((c) => c.name === name)).toBe(true);
      }
    }
    expect(named).toBeGreaterThan(0);
  });
});

describe("learning profiles", () => {
  it("face value reads printed numbers only", () => {
    expect(faceValue(CARDS.porTres)).toBe(8);
    expect(faceValue(CARDS.poach)).toBe(3);
    expect(faceValue(CARDS.wallRebound)).toBe(1);
    expect(faceValue(CARDS.secondWind)).toBe(0);
  });

  it("are deterministic", () => {
    for (const s of [FACE_VALUE, UI_GREEDY]) {
      const m = newMatch(5);
      expect(s.create(1, CURRENT_MODEL)(m)).toEqual(s.create(1, CURRENT_MODEL)(m));
    }
  });
});

describe("feedback experiments", () => {
  it("hint followers are deterministic and the observer leaves decisions unchanged", async () => {
    const { UI_GREEDY_V1, observed } = await import("./feedback");
    const m = newMatch(6);
    expect(UI_GREEDY_V1.create(1, CURRENT_MODEL)(m)).toEqual(UI_GREEDY_V1.create(1, CURRENT_MODEL)(m));
    const log: import("./feedback").HintObservation[] = [];
    const { strategy, model } = observed(UI_GREEDY_V1, log);
    const watched = runMatch(strategy, STONE_WALL, 6, model);
    const plain = runMatch(UI_GREEDY_V1, STONE_WALL, 6);
    expect(watched.rallies.map((r) => r.cards)).toEqual(plain.rallies.map((r) => r.cards));
    expect(log).toHaveLength(watched.rallies.length);
    for (const o of log) expect(o.tips).toHaveLength(1 + watched.rallies[log.indexOf(o)]!.cards.length);
  });

  it("a hint follower never keeps playing after the energy-saving hint", async () => {
    const { UI_GREEDY_V1, observed } = await import("./feedback");
    const log: import("./feedback").HintObservation[] = [];
    const { strategy, model } = observed(UI_GREEDY_V1, log);
    runMatch(strategy, TIDE_BREAKERS, 8, model);
    expect(log.some((o) => o.continuedAfterSave)).toBe(false);
  });
});
