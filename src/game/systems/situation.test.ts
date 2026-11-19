import { describe, expect, it } from "vitest";
import type { MatchState } from "@/types/game";
import { previewRally } from "./resolution";
import { ENERGY_WORTH, SAVE_TIP, SAVE_TIP_DRAW, coverageWarningRow, describeSituation, enoughHint, savingHint } from "./situation";
import { tacticalOutlook } from "./outlook";
import { bestReachableChance, expectedWinChance, searchBestPlay } from "@/game/engine/forecast";
import { canPlayCard, createMatch, playCard } from "@/game/engine/match";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import type { OpponentProfile } from "@/types/game";
import type { ResponseRow } from "./outlook";
import { RESPONSE_CONFIG } from "@/game/rules/responseConfig";
import { CARDS } from "@/data/cards/cards";
import { STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { newMatch, withHand, withRally } from "@/game/testing/fixtures";

const TOUGH = /^Tough point/;
const matchVs = (opponent: OpponentProfile, seed: number) =>
  createMatch({ seed, tournament: COSTA_LIMA_OPEN, home: HOME_TEAM, opponent, deck: buildDeck(STARTER_DECK) });
const smash = TIDE_BREAKERS.moves.find((m) => m.id === "smash")!;

/** Normal point, rivals smashing from the net, home at the baseline. */
function rally(energy: number, ...cards: Parameters<typeof withHand>[1][]): MatchState {
  const m = withRally(withHand(newMatch(), ...cards), {
    plan: { move: smash, hitter: "reves", reasons: [] },
    intent: { move: smash, hitter: "reves", reasons: [] },
    threat: smash.pressure,
    positions: { home: "baseline", away: "net" },
    stakes: { level: "normal", label: null, teams: [] },
  });
  return { ...m, energy: { current: energy, max: energy, banked: 0, borrowed: 0 }, statuses: { home: [], away: [] }, fatigue: { home: 0, away: 0 } };
}

describe("'Tough point' hint (regression: it used to show on every normal point)", () => {
  it("is not shown when the hand can still win, even though the pre-card forecast is 0 %", () => {
    const m = rally(5, "porTres", "globo", "chiquita");
    expect(previewRally(m).winChance).toBe(0);
    expect(bestReachableChance(m)).toBeGreaterThan(0.25);
    expect(describeSituation(m).tip).not.toMatch(TOUGH);
  });

  it("is shown when even the best play stays below the threshold", () => {
    const m = rally(1, "splitStep", "callIt");
    expect(bestReachableChance(m)).toBeLessThan(0.25);
    expect(describeSituation(m).tip).toMatch(TOUGH);
  });

  it("re-evaluates from the current state as cards are played", () => {
    let m = rally(5, "porTres", "globo", "chiquita");
    m = playCard(m, "t-0");
    expect(describeSituation(m).tip).not.toMatch(TOUGH);
    // Spent on a card that cannot win alone, with nothing useful left: after cards the energy-saving hint takes over.
    let weak = rally(3, "wallRebound", "splitStep", "porTres");
    weak = playCard(weak, "t-0");
    expect(describeSituation(weak).tipKind).toBe("save");
  });

  it("is never shown on big points or after the rally is resolved", () => {
    const big = withRally(rally(1, "splitStep"), { stakes: { level: "game", label: "Game point", teams: ["home"] } });
    expect(describeSituation(big).tip).not.toMatch(TOUGH);
    const resolved = withRally(rally(1, "splitStep"), { phase: "resolved" });
    expect(describeSituation(resolved).tip).not.toMatch(TOUGH);
  });

  it("does not peek at the draw pile", () => {
    // Split Step would draw Por Tres, but the player cannot know that.
    let m = rally(4, "splitStep");
    m = { ...m, deck: { ...m.deck, draw: [{ uid: "top", def: CARDS.porTres }, ...m.deck.draw] } };
    expect(searchBestPlay(m).winChance).toBeGreaterThan(bestReachableChance(m));
    expect(describeSituation(m).tip).toMatch(TOUGH);
  });
});

describe("energy-saving hint", () => {
  it("shows after a commitment that the hand can no longer turn into a fair chance", () => {
    let m = rally(3, "wallRebound", "callIt", "porTres");
    m = playCard(m, "t-0");
    const s = describeSituation(m);
    expect(s.tipKind).toBe("save");
    expect(s.tip).toBe(SAVE_TIP);
    expect(expectedWinChance(m)).toBeLessThan(RESPONSE_CONFIG.outlook.unfavorableBelow);
    expect(bestReachableChance(m)).toBeLessThan(RESPONSE_CONFIG.outlook.unfavorableBelow);
  });

  it("is cautious when a draw card could change the hand, and still never peeks at the draw pile", () => {
    let m = rally(3, "wallRebound", "splitStep", "porTres");
    m = { ...m, deck: { ...m.deck, draw: [{ uid: "top", def: CARDS.porTres }, ...m.deck.draw] } };
    m = playCard(m, "t-0");
    expect(savingHint(m)).toBe(SAVE_TIP_DRAW);
  });

  it("is not shown merely because the outlook is unfavorable", () => {
    // Before any card: unfavorable (0 %), but the hand can still win → no saving advice.
    const fresh = rally(5, "porTres", "globo", "chiquita");
    expect(expectedWinChance(fresh)).toBeLessThan(0.35);
    expect(savingHint(fresh)).toBeNull();
    // After one card the hand can still turn it.
    expect(savingHint(playCard(fresh, "t-1"))).toBeNull();
  });

  it("never on big points, and not when nothing is left to save", () => {
    let big = withRally(rally(3, "wallRebound", "callIt", "porTres"), { stakes: { level: "game", label: "Break point", teams: ["away"] } });
    big = playCard(big, "t-0");
    expect(savingHint(big)).toBeNull();
    expect(describeSituation(big).tipKind).not.toBe("save");
    let broke = rally(1, "wallRebound", "porTres");
    broke = playCard(broke, "t-0");
    expect(broke.energy.current).toBe(0);
    expect(savingHint(broke)).toBeNull();
  });
});

describe("tip corrections", () => {
  it("names a card only when it is in hand", () => {
    const without = withRally(rally(3, "porTres", "chiquita"), { positions: { home: "net", away: "net" } });
    const tips = [describeSituation(without).tip];
    expect(tips.join(" ")).not.toMatch(/Globo/);
    const smashNoCards = rally(3, "porTres");
    expect(describeSituation(withHand(smashNoCards)).tip).not.toMatch(/Globo/);
  });

  it("the drive tip follows the archetype: no 'good rally to attack' against the Defender", () => {
    const drive = STONE_WALL.moves.find((m) => m.kind === "drive")!;
    const m = withRally(
      { ...rally(3), opponent: STONE_WALL },
      { plan: { move: drive, hitter: "drive", reasons: [] }, intent: { move: drive, hitter: "drive", reasons: [] }, threat: drive.pressure, positions: { home: "baseline", away: "baseline" } },
    );
    const s = describeSituation(withHand(m));
    expect(s.tip).not.toMatch(/good rally to attack/);
    if (s.tipKind === "plan") expect(s.tip).toMatch(/absorb/);
  });

  it("coverage warnings are about responses, not the plan (its coverage is on the Clash meter)", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = describeSituation(newMatch(seed));
      if (s.tipKind === "watch") expect(s.tip).not.toMatch(new RegExp(`Watch the ${newMatch(seed).rally.plan.move.name}`, "i"));
    }
  });

  it("coverage warnings name a realistic open shot and say whether it is exposed or only contested", () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const opponent of [TIDE_BREAKERS, STONE_WALL]) {
        let m = matchVs(opponent, seed);
        for (let k = 0; k < 3; k++) {
          const s = describeSituation(m);
          if (s.tipKind === "watch") {
            const row = tacticalOutlook(m).rows.find((r) => s.tip.startsWith(`Watch the ${r.move.name.toLowerCase()}`))!;
            expect(row.isPlan).toBe(false);
            expect(row.likelihood).not.toBe("unlikely");
            expect(row.coverage).not.toBe("covered");
            expect(s.tip).toMatch(row.coverage === "exposed" ? /exposed/ : /only contests/);
          }
          // Only energy counts (visible) may appear as numbers; never a percentage outside the Tough-point threshold.
          if (s.tipKind !== "tough") expect(s.tip).not.toMatch(/%/);
          if (s.tipKind !== "tough" && s.tipKind !== "enough") expect(s.tip).not.toMatch(/[0-9]/);
          const card = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
          if (!card) break;
          m = playCard(m, card.uid);
        }
      }
    }
  });

  it("warning rule: likely responses (exposed before contested); possible ones only once committed and still exposed", () => {
    const base = tacticalOutlook(newMatch(1)).rows[0]!;
    const row = (id: string, likelihood: ResponseRow["likelihood"], coverage: ResponseRow["coverage"], probability: number, isPlan = false): ResponseRow => ({
      ...base,
      move: { ...base.move, id },
      likelihood,
      coverage,
      probability,
      isPlan,
    });
    const plan = row("plan", "likely", "exposed", 0.5, true);
    const contestedLikely = row("a", "likely", "contested", 0.46);
    const exposedPossible = row("b", "possible", "exposed", 0.3);
    expect(coverageWarningRow([plan, contestedLikely, exposedPossible], false)?.move.id).toBe("a");
    expect(coverageWarningRow([plan, contestedLikely, exposedPossible], true)?.move.id).toBe("b");
    expect(coverageWarningRow([plan, exposedPossible], false)).toBeUndefined();
    expect(coverageWarningRow([plan, row("c", "possible", "contested", 0.3)], true)).toBeUndefined();
    expect(coverageWarningRow([plan, row("d", "likely", "covered", 0.5)], true)).toBeUndefined();
  });
});

describe("'more cards add little' hint (concentration)", () => {
  it("fires only after a commitment that is not unfavorable, and only when no single card is worth its energy", () => {
    let fired = 0;
    for (let seed = 1; seed <= 150; seed++) {
      for (const opponent of [TIDE_BREAKERS, STONE_WALL]) {
        let m = matchVs(opponent, seed);
        for (let k = 0; k < 3; k++) {
          const hint = enoughHint(m);
          if (hint) {
            fired++;
            expect(m.rally.played.length).toBeGreaterThan(0);
            expect(m.rally.stakes.level).toBe("normal");
            expect(expectedWinChance(m)).toBeGreaterThanOrEqual(RESPONSE_CONFIG.outlook.unfavorableBelow);
            expect(hint).toMatch(/carries over: \d energy next rally\.$/);
            expect(hint).not.toMatch(/%/);
            for (const c of m.deck.hand) {
              const check = canPlayCard(m, c.uid);
              if (!check.ok || c.def.effects.some((e) => e.kind === "draw")) continue;
              const gain = expectedWinChance(playCard(m, c.uid)) - expectedWinChance(m);
              // Spending also loses carried energy (at most the card's cost).
              expect(gain).toBeLessThanOrEqual(ENERGY_WORTH * Math.max(1, check.cost) + 1e-9);
            }
            expect(describeSituation(m).tipKind === "enough" || describeSituation(m).tipKind === "tough").toBe(true);
          }
          const card = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
          if (!card) break;
          m = playCard(m, card.uid);
        }
      }
    }
    expect(fired).toBeGreaterThan(0);
  });

  it("is silent before any card, on big points and with nothing left to carry", () => {
    const fresh = rally(5, "porTres", "callIt");
    expect(enoughHint(fresh)).toBeNull();
    let big = withRally(rally(5, "porTres", "callIt"), { stakes: { level: "set", label: "Set point", teams: ["home"] } });
    big = playCard(big, "t-0");
    expect(enoughHint(big)).toBeNull();
    let spent = rally(3, "porTres", "callIt");
    spent = playCard(spent, "t-0");
    expect(spent.energy.current).toBe(0);
    expect(enoughHint(spent)).toBeNull();
  });
});
