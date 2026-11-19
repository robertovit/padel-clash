import { describe, expect, it } from "vitest";
import { endRally, nextRally, playCard } from "@/game/engine/match";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";
import { NO_HABITS, habitsOf, recordHabits } from "./habits";

describe("player habits", () => {
  const rally = (over: Partial<Parameters<typeof recordHabits>[1]>) => ({ ...newMatch().rally, ...over });

  it("counts visible commitments; the net only on rallies the rivals served", () => {
    let h = NO_HABITS;
    h = recordHabits(h, rally({ positions: { home: "net", away: "net" } }), true);
    expect(h).toMatchObject({ rallies: 1, receiving: 0, net: 0 });
    h = recordHabits(h, rally({ positions: { home: "net", away: "net" }, guard: 1 }), false);
    expect(h).toMatchObject({ rallies: 2, receiving: 1, net: 1, guard: 1 });
  });

  it("a habit is established after three rallies at half or more", () => {
    let h = NO_HABITS;
    const atNet = rally({ positions: { home: "net", away: "net" } });
    h = recordHabits(recordHabits(h, atNet, false), atNet, false);
    expect(habitsOf(h)).toEqual([]);
    const deep = rally({ positions: { home: "baseline", away: "net" } });
    h = recordHabits(h, deep, false);
    expect(habitsOf(h)).toEqual(["net"]);
    h = recordHabits(recordHabits(h, deep, false), deep, false);
    expect(habitsOf(h)).toEqual([]);
  });

  it("the engine records habits at End Rally", () => {
    let m = withRally(withHand(newMatch(), "wallRebound"), {});
    m = { ...m, energy: { current: 5, max: 5, banked: 0, borrowed: 0 } };
    m = playCard(m, "t-0");
    const after = endRally(m).state;
    expect(after.habits.rallies).toBe(1);
    expect(after.habits.guard).toBe(1);
    expect(nextRally(after).habits).toEqual(after.habits);
  });
});
