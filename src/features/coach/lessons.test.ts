import { describe, expect, it } from "vitest";
import { createCareer, chooseStop, endRally, recordResult } from "@/game";
import { COSTA_LIMA_DRAW } from "@/data/tournaments/tournaments";
import { REWARD_POOL, STARTER_DECK } from "@/data/cards/starterDeck";
import { newMatch } from "@/game/testing/fixtures";
import { LESSONS, currentLesson, type CoachContext } from "./lessons";

const base = (over: Partial<CoachContext> = {}): CoachContext => ({
  screen: "match",
  match: newMatch(),
  replaying: false,
  career: createCareer(COSTA_LIMA_DRAW, 3, STARTER_DECK),
  def: COSTA_LIMA_DRAW,
  seen: [],
  tipKind: "plan",
  ...over,
});

describe("coach lessons", () => {
  it("ids are unique and every lesson has an anchor and short text", () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.anchor.length).toBeGreaterThan(0);
      expect(l.body.length).toBeLessThan(220);
    }
  });

  it("the first match teaches in order: plan, play, then nothing over a playback", () => {
    expect(currentLesson(base())?.id).toBe("plan");
    expect(currentLesson(base({ seen: ["plan"] }))?.id).toBe("play");
    expect(currentLesson(base({ replaying: true }))).toBeNull();
    const resolved = endRally(newMatch()).state;
    expect(currentLesson(base({ match: resolved, seen: ["plan"] }))?.id).toBe("result");
  });

  it("the hub teaches the map, then the stop", () => {
    const won = recordResult(COSTA_LIMA_DRAW, createCareer(COSTA_LIMA_DRAW, 3, STARTER_DECK), true, []);
    expect(currentLesson(base({ screen: "hub", career: won }))?.id).toBe("map");
    const atStop = chooseStop(won, 1, REWARD_POOL);
    expect(currentLesson(base({ screen: "hub", career: atStop }))?.id).toBe("stop");
    expect(currentLesson(base({ screen: "hub", career: won, seen: ["map"] }))).toBeNull();
  });

  it("a seen lesson never comes back", () => {
    const all = LESSONS.map((l) => l.id);
    expect(currentLesson(base({ seen: all }))).toBeNull();
  });
});
