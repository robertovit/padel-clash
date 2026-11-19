import { describe, expect, it } from "vitest";
import type { MatchState, OpponentProfile } from "@/types/game";
import { canPlayCard, createMatch, endRally, nextRally, playCard } from "@/game/engine/match";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { STONE_WALL, TIDE_BREAKERS } from "@/data/opponents/rivals";
import { withHand, withRally } from "@/game/testing/fixtures";
import { answerHints } from "./cardHints";
import { totalsWithRolls } from "./resolution";
import { withRivalShot } from "./rivalResponse";

const matchVs = (opponent: OpponentProfile, seed: number) =>
  createMatch({ seed, tournament: COSTA_LIMA_OPEN, home: HOME_TEAM, opponent, deck: buildDeck(STARTER_DECK) });

/** Normal point vs `opponent` with the given plan shot and zones. */
function planned(opponent: OpponentProfile, kind: string, home: "net" | "baseline", away: "net" | "baseline", ...cards: Parameters<typeof withHand>[1][]): MatchState {
  const move = opponent.moves.find((m) => m.kind === kind)!;
  const intent = { move, hitter: "reves" as const, reasons: [] };
  const m = withRally(withHand(matchVs(opponent, 3), ...cards), {
    plan: intent,
    intent,
    threat: move.pressure,
    positions: { home, away },
    stakes: { level: "normal", label: null, teams: [] },
  });
  return { ...m, energy: { current: 3, max: 3, banked: 0, borrowed: 0 }, statuses: { home: [], away: [] }, fatigue: { home: 0, away: 0 } };
}

describe("conditional card feedback", () => {
  it("tags a card whose answer meets a likely shot once it is played", () => {
    // The Defender plans a lob – and lobs a team at the net even more after Bandeja takes you there.
    expect(answerHints(planned(STONE_WALL, "lob", "baseline", "baseline", "bandeja"))["t-0"]).toBe("Answers the likely lob");
    // Off the Glass vs the Aggressor's planned smash (they mostly stick to the plan).
    expect(answerHints(planned(TIDE_BREAKERS, "smash", "baseline", "net", "wallRebound"))["t-0"]).toBe("Counters the likely smash");
  });

  it("stays silent when the answered shot is not likely", () => {
    // Rivals pushed deep: a volley is unlikely, so Chiquita gets no tag.
    expect(answerHints(planned(TIDE_BREAKERS, "drive", "baseline", "baseline", "chiquita"))["t-0"]).toBeUndefined();
    // Cards without an answer effect never get one.
    expect(answerHints(planned(TIDE_BREAKERS, "smash", "baseline", "net", "porTres", "vibora"))).toEqual({});
  });

  it("does not depend on the hidden response draw, and only applies while planning to affordable cards", () => {
    const m = planned(STONE_WALL, "smash", "baseline", "net", "bandeja", "wallRebound", "splitStep");
    for (const rngState of [1, 99, 123456]) expect(answerHints({ ...m, rngState })).toEqual(answerHints(m));
    expect(answerHints({ ...m, energy: { ...m.energy, current: 0 } })).toEqual({});
    expect(answerHints(withRally(m, { phase: "resolved" }))).toEqual({});
  });

  it("speaks in words only", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const text of Object.values(answerHints(matchVs(seed % 2 ? TIDE_BREAKERS : STONE_WALL, seed)))) {
        expect(text).toMatch(/^(Answers the likely|Counters the likely|Useful if they switch)/);
        expect(text).not.toMatch(/[0-9%]/);
      }
    }
  });
});

describe("rally outcome cause", () => {
  it("is consistent with the actual resolution", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      let m = matchVs(seed % 2 ? TIDE_BREAKERS : STONE_WALL, seed);
      for (let r = 0; r < 6 && !m.score.winner; r++) {
        // Vary the commitment: nothing, one card, or everything affordable.
        const cards = (seed + r) % 3;
        for (let k = 0; k < (cards === 2 ? 5 : cards); k++) {
          const card = m.deck.hand.find((c) => canPlayCard(m, c.uid).ok);
          if (card) m = playCard(m, card.uid);
        }
        const { state, result } = endRally(m);
        const cause = result!.cause;
        seen.add(`${result!.winner}:${cause.kind}`);
        expect(cause.text).not.toMatch(/[0-9%]/);
        if (m.rally.played.length === 0 && result!.winner === "away") expect(cause.kind).toBe("saved");
        if (cause.kind === "bounce") expect(result!.decidedByLuck).toBe(true);
        if (result!.decidedByLuck && m.rally.played.length > 0) expect(cause.kind).toBe("bounce");
        if (cause.kind === "read") {
          expect(result!.winner).toBe("away");
          expect(result!.response.switched).toBe(true);
          const vsPlan = totalsWithRolls(withRivalShot(m, m.rally.plan.move, m.rally.plan.hitter), result!.home.variance, result!.away.variance);
          expect(vsPlan.home).toBeGreaterThan(vsPlan.away);
        }
        if (cause.kind === "answered") expect(result!.winner).toBe("home");
        m = nextRally(state);
      }
    }
    for (const kind of ["away:saved", "away:bounce", "away:read", "away:commitment", "home:bounce", "home:commitment"]) expect(seen).toContain(kind);
  });

  it("names the answering card when an answer won the point", () => {
    let found = false;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      let m = planned(STONE_WALL, "lob", "baseline", "baseline", "bandeja", "vibora", "poach");
      m = { ...m, rngState: seed, energy: { ...m.energy, current: 6 } };
      m = playCard(playCard(playCard(m, "t-0"), "t-1"), "t-2");
      const { result } = endRally(m);
      if (result!.cause.kind === "answered") {
        expect(result!.cause.text).toMatch(/^Bandeja answered their/);
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});
