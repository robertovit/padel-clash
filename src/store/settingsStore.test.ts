import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings } from "./settingsStore";
import { REPLAY, replayTimeline } from "@/animation/motion";
import { sfx } from "@/audio/sfx";

describe("settings", () => {
  it("falls back to defaults for missing, broken or invalid values", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ sound: "yes", volume: 3, speed: "warp" }))).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ sound: false, volume: 0.25, speed: "fast" }))).toEqual({ sound: false, volume: 0.25, speed: "fast", playback: "full" });
    expect(parseSettings(JSON.stringify({ playback: "quick" })).playback).toBe("quick");
    expect(parseSettings(JSON.stringify({ playback: "slow-mo" })).playback).toBe("full");
  });

  it("fast replay halves the whole timeline and keeps its order", () => {
    expect(replayTimeline("normal")).toEqual(REPLAY);
    const fast = replayTimeline("fast");
    expect(fast.total).toBeCloseTo(REPLAY.total / 2, 9);
    expect(fast.shot).toBeLessThan(fast.impact);
    expect(fast.impact).toBeLessThan(fast.total);
  });

  it("sound effects are silent no-ops where there is no audio (tests, servers)", () => {
    for (const play of Object.values(sfx)) expect(() => play()).not.toThrow();
  });
});
