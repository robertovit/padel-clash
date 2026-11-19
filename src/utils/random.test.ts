import { describe, expect, it } from "vitest";
import { nextFloat, nextInt, pickWeighted, shuffle } from "./random";
import { canPlayCard, endRally, nextRally, playCard } from "@/game/engine/match";
import type { MatchState } from "@/types/game";
import { newMatch } from "@/game/testing/fixtures";

describe("seeded random", () => {
  it("is a pure function of the state", () => {
    expect(nextFloat(123)).toEqual(nextFloat(123));
    expect(nextFloat(123).value).not.toBe(nextFloat(124).value);
  });

  it("nextInt stays in range", () => {
    let s = 7;
    for (let i = 0; i < 500; i++) {
      const r = nextInt(s, 0, 3);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThanOrEqual(3);
      s = r.state;
    }
  });

  it("shuffle is a deterministic permutation", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffle(99, items).value;
    expect(a).toEqual(shuffle(99, items).value);
    expect([...a].sort()).toEqual(items);
  });

  it("pickWeighted never picks zero-weight items", () => {
    let s = 1;
    for (let i = 0; i < 200; i++) {
      const r = pickWeighted(s, ["a", "b"], (x) => (x === "a" ? 0 : 1));
      expect(r.value).toBe("b");
      s = r.state;
    }
  });
});

/** Simple scripted player: play the first affordable card, then end the rally. */
function simulate(seed: number): MatchState {
  let m = newMatch(seed);
  for (let i = 0; i < 2000 && !m.score.winner; i++) {
    if (m.rally.phase === "resolved") m = nextRally(m);
    else {
      const card = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
      m = card ? playCard(m, card.uid) : endRally(m).state;
    }
  }
  return m;
}

describe("match determinism", () => {
  it("same seed and same inputs give the same match", () => {
    expect(simulate(21)).toEqual(simulate(21));
  });

  it("different seeds give different matches", () => {
    const a = simulate(21).history.map((r) => r.winner).join();
    const b = simulate(22).history.map((r) => r.winner).join();
    expect(a).not.toBe(b);
  });
});
