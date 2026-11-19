import { describe, expect, it } from "vitest";
import { DEFAULT_COACH, parseCoach } from "./coachStore";

describe("coach store", () => {
  it("falls back to defaults for missing or broken storage", () => {
    expect(parseCoach(null)).toEqual(DEFAULT_COACH);
    expect(parseCoach("{oops")).toEqual(DEFAULT_COACH);
    expect(parseCoach(JSON.stringify({ enabled: "yes", seen: [1, "plan"], runsFinished: -2 }))).toEqual({ enabled: true, seen: ["plan"], runsFinished: 0 });
    expect(parseCoach(JSON.stringify({ enabled: false, seen: ["map"], runsFinished: 2 }))).toEqual({ enabled: false, seen: ["map"], runsFinished: 2 });
  });
});
