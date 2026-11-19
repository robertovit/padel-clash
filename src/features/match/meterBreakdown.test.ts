import { describe, expect, it } from "vitest";
import { endRally, playCard, previewRally } from "@/game";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";
import { meterChips, resultChips } from "./meterBreakdown";

const sum = (xs: { amount: number }[]) => xs.reduce((t, c) => t + c.amount, 0);

describe("meter breakdown", () => {
  it("adds up to the numbers the meter shows", () => {
    for (const seed of [1, 2, 3, 4, 5, 42]) {
      const m = newMatch(seed);
      const p = previewRally(m);
      const chips = meterChips(m);
      expect(sum(chips.home)).toBe(p.home);
      expect(sum(chips.away)).toBe(p.away);
      expect(chips.away[0]?.kind).toBe("shot");
      expect(chips.away[0]?.amount).toBe(m.rally.plan.move.pressure);
    }
  });

  it("shows Guard as its own chip that lowers the threat", () => {
    const m = withHand(newMatch(3), "wallRebound");
    const after = playCard(m, "t-0");
    const guard = meterChips(after).away.find((c) => c.kind === "guard");
    expect(guard?.amount).toBeLessThan(0);
    expect(sum(meterChips(after).away)).toBe(previewRally(after).away);
  });

  it("shows Exposed on the side it helps", () => {
    const m = withHand(newMatch(3), "chiquita");
    const after = playCard(m, "t-0");
    expect(meterChips(after).home.find((c) => c.kind === "exposed")?.amount).toBe(2);
  });

  it("explains a resolved rally including the rolls", () => {
    const m = withRally(newMatch(7), {});
    const out = endRally(m);
    const r = out.result!;
    const chips = resultChips(r);
    expect(sum(chips.home)).toBe(r.home.total);
    expect(sum(chips.away)).toBe(Math.max(0, r.away.total));
  });
});
