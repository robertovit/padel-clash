import { describe, expect, it } from "vitest";
import type { MatchFormat, ScoreState, TeamId } from "@/types/game";
import { awardPoint, createScore, formatPoints, isGamePoint, pointStakes } from "./scoring";

const FAST: MatchFormat = { setsToWin: 1, gamesPerSet: 4, goldenPoint: true, tiebreakTo: 7 };
const CLASSIC: MatchFormat = { setsToWin: 2, gamesPerSet: 6, goldenPoint: false, tiebreakTo: 7 };

function play(score: ScoreState, format: MatchFormat, winners: string): ScoreState {
  return [...winners].reduce<ScoreState>(
    (s, ch) => awardPoint(s, format, (ch === "h" ? "home" : "away") as TeamId),
    score,
  );
}

describe("scoring", () => {
  it("counts 15-30-40 and labels the points", () => {
    const s = play(createScore(), FAST, "hha");
    expect(formatPoints(s)).toEqual({ home: "30", away: "15" });
  });

  it("golden point decides the game at 40-40", () => {
    const deuce = play(createScore(), FAST, "hhhaaa");
    expect(formatPoints(deuce)).toEqual({ home: "40", away: "40" });
    expect(isGamePoint(deuce, FAST)).toBe(true);
    const done = awardPoint(deuce, FAST, "away");
    expect(done.games).toEqual({ home: 0, away: 1 });
    expect(done.points).toEqual({ home: 0, away: 0 });
  });

  it("uses advantage when golden point is off", () => {
    const adv = play(createScore(), CLASSIC, "hhhaaah");
    expect(formatPoints(adv)).toEqual({ home: "AD", away: "40" });
    const back = awardPoint(adv, CLASSIC, "away");
    expect(back.games).toEqual({ home: 0, away: 0 });
    const won = play(back, CLASSIC, "hh");
    expect(won.games).toEqual({ home: 1, away: 0 });
  });

  it("switches server after every game", () => {
    const s = play(createScore("home"), FAST, "hhhh");
    expect(s.server).toBe("away");
  });

  it("wins a short set and the match", () => {
    const s = play(createScore(), FAST, "hhhh".repeat(4));
    expect(s.sets.home).toBe(1);
    expect(s.setHistory).toEqual([{ home: 4, away: 0 }]);
    expect(s.winner).toBe("home");
    // Points after the match are ignored.
    expect(awardPoint(s, FAST, "away")).toBe(s);
  });

  it("plays a tiebreak at 4-4", () => {
    const s = play(createScore(), FAST, "hhhhaaaa".repeat(4));
    expect(s.tiebreak).toBe(true);
    const tb = play(s, FAST, "hhhhhh");
    expect(tb.winner).toBeNull();
    expect(formatPoints(tb)).toEqual({ home: "6", away: "0" });
    const won = awardPoint(tb, FAST, "home");
    expect(won.winner).toBe("home");
    expect(won.setHistory).toEqual([{ home: 5, away: 4 }]);
  });
});

describe("point stakes", () => {
  const stakes = (winners: string, format = FAST, server: TeamId = "home") =>
    pointStakes(play(createScore(server), format, winners), format);

  it("normal points have no label", () => {
    expect(stakes("ha")).toEqual({ level: "normal", label: null, teams: [] });
  });

  it("game point for the server, break point for the receiver", () => {
    expect(stakes("hhh")).toMatchObject({ level: "game", label: "Game point", teams: ["home"] });
    expect(stakes("aaa")).toMatchObject({ level: "game", label: "Break point", teams: ["away"] });
  });

  it("golden point at 40–40", () => {
    expect(stakes("hhhaaa")).toMatchObject({ level: "game", label: "Golden point", teams: ["home", "away"] });
  });

  it("set and match points", () => {
    // 3–0 in games, 40–0: winning the game wins the one-set match.
    expect(stakes("hhhh".repeat(3) + "hhh")).toMatchObject({ level: "match", label: "Match point" });
    // Best of three: winning the first set is a set point.
    expect(stakes("hhhh".repeat(5) + "hhh", CLASSIC)).toMatchObject({ level: "set", label: "Set point" });
  });

  it("agrees with the scoring rules in a tiebreak", () => {
    const tb = play(createScore(), FAST, "hhhhaaaa".repeat(4) + "hhhhhh");
    expect(pointStakes(tb, FAST)).toMatchObject({ level: "match", teams: ["home"] });
  });
});
