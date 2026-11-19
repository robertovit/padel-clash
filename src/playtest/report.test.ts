import { describe, expect, it } from "vitest";
import { createCareer, recordResult } from "@/game";
import { COSTA_LIMA_DRAW } from "@/data/tournaments/tournaments";
import { STARTER_DECK } from "@/data/cards/starterDeck";
import { buildRunReport } from "./report";
import { saveFile } from "./save";

describe("playtest run report", () => {
  it("bundles the run, the matches, coach notes and answers – words and counts only", () => {
    const career = recordResult(COSTA_LIMA_DRAW, createCareer(COSTA_LIMA_DRAW, 9, STARTER_DECK, true), false, [[1, 3]]);
    const report = buildRunReport({
      id: "x",
      def: COSTA_LIMA_DRAW,
      career,
      matches: [{ round: "Quarterfinal", opponent: "tide-breakers", seed: 5, won: false, sets: [[1, 3]], log: { rallies: 20 } }],
      startedAt: 0,
      now: 600_000,
      coach: { enabled: true, seen: ["plan"] },
      settings: { playback: "full", speed: "normal" },
      feedback: { energy: "It carries over" },
    });
    expect(report.minutes).toBe(10);
    expect(report.run).toMatchObject({ debut: true, status: "eliminated", draw: career.draw });
    expect(report.matches).toHaveLength(1);
    expect(report.feedback.energy).toBe("It carries over");
    // Serialisable and far under the store's 256 KiB document limit.
    expect(JSON.stringify(report).length).toBeLessThan(256 * 1024);
  });

  it("saving without a browser or a viewer fails softly", async () => {
    expect(await saveFile("x.json", "{}")).toBe("failed");
  });
});
