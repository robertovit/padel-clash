import { describe, expect, it } from "vitest";
import { canPlayCard, endRally, nextRally, playCard } from "@/game";
import { newMatch } from "@/game/testing/fixtures";
import { exportLog, logEntry, matchStats, startTrace, type PlaytestEntry } from "./playtestLog";

describe("playtest log", () => {
  it("records what the player saw and did, words only", () => {
    let m = newMatch(7);
    const entries: PlaytestEntry[] = [];
    for (let r = 0; r < 8 && !m.score.winner; r++) {
      const trace = startTrace(m, 1000);
      const card = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
      if (card && r % 2) m = playCard(m, card.uid);
      const { state, result } = endRally(m);
      const entry = logEntry(trace, m, result!, 13_500);
      expect(entry.seconds).toBe(12.5);
      expect(entry.cards).toEqual(m.rally.played.map((c) => c.def.id));
      expect(entry.won).toBe(result!.winner === "home");
      expect(["favorable", "neutral", "unfavorable"]).toContain(entry.bandEnd);
      entries.push(entry);
      m = nextRally(state);
    }
    const out = exportLog(7, m, entries);
    expect(out.rallies).toBe(entries.length);
    expect(out.summary.minutes).toBeCloseTo((entries.length * 12.5) / 60, 1);
    // No exact probabilities in the export.
    expect(JSON.stringify(out)).not.toMatch(/winChance|probability/);
  });
});

describe("match stats", () => {
  const entry = (over: Partial<PlaytestEntry>): PlaytestEntry => ({
    rally: 1,
    stakes: "normal",
    plan: "smash",
    tipStart: "plan",
    tipEnd: "plan",
    energyStart: 3,
    energyEnd: 0,
    carried: 0,
    cards: [],
    tagged: [],
    bandEnd: "neutral",
    actual: "smash",
    switched: false,
    won: true,
    cause: "commitment",
    seconds: 10,
    ...over,
  });

  it("counts points, big points, saves, causes and most played cards", () => {
    const s = matchStats([
      entry({ won: true, cards: ["vibora", "bandeja"], tagged: ["bandeja"], cause: "answered" }),
      entry({ won: false, cards: [], carried: 2, cause: "saved" }),
      entry({ won: false, stakes: "game", cards: ["vibora"], cause: "bounce" }),
      entry({ won: true, stakes: "set", cards: ["vibora", "porTres"], cause: "commitment" }),
    ]);
    expect(s).toMatchObject({ pointsWon: 2, pointsLost: 2, bigWon: 1, bigPlayed: 2, savedRallies: 1, taggedPlays: 1 });
    expect(s.carriedPerRally).toBe(0.5);
    expect(s.lostTo).toEqual({ saved: 1, bounce: 1 });
    expect(s.wonBy).toEqual({ answered: 1, commitment: 1 });
    expect(s.mostPlayed[0]).toEqual(["vibora", 3]);
  });

  it("handles an empty log", () => {
    expect(matchStats([])).toMatchObject({ pointsWon: 0, pointsLost: 0, carriedPerRally: 0, mostPlayed: [] });
  });
});
