import { describe, expect, it } from "vitest";
import type { MatchState } from "@/types/game";
import { createMatch, playCard, previewPlay, previewRally } from "@/game";
import { describePlay } from "./feedback";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { TIDE_BREAKERS } from "@/data/opponents/rivals";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { CARDS } from "@/data/cards/cards";

function matchWith(...ids: (keyof typeof CARDS)[]): MatchState {
  const m = createMatch({ seed: 5, tournament: COSTA_LIMA_OPEN, home: HOME_TEAM, opponent: TIDE_BREAKERS, deck: buildDeck(STARTER_DECK) });
  const hand = ids.map((id, i) => ({ uid: `t-${i}`, def: CARDS[id] }));
  return { ...m, deck: { ...m.deck, hand }, rally: { ...m.rally, positions: { home: "net", away: "net" } } };
}

describe("play feedback", () => {
  it("describes pressure and a rival debuff as good news", () => {
    const before = matchWith("vibora");
    const items = describePlay(before, playCard(before, "t-0"), 2);
    expect(items).toEqual([
      { text: "+4 Pressure", tone: "lime", anchor: "home" },
      { text: "+1 Exposed", tone: "lime", anchor: "away" },
    ]);
  });

  it("reports moves, energy gains and own debuffs", () => {
    const before = matchWith("globo", "secondWind");
    const afterGlobo = playCard(before, "t-0");
    expect(describePlay(before, afterGlobo, 1)).toEqual([
      { text: "+1 Pressure", tone: "lime", anchor: "home" },
      { text: "Pushed to baseline", tone: "lime", anchor: "away" },
      { text: "+1 Fatigue", tone: "lime", anchor: "away" },
    ]);
    const afterWind = playCard(afterGlobo, "t-1");
    expect(describePlay(afterGlobo, afterWind, 0)).toEqual([
      { text: "+2 Energy", tone: "lime", anchor: "home" },
      { text: "+1 Fatigue", tone: "flare", anchor: "home" },
    ]);
  });
});

describe("previewPlay", () => {
  it("forecasts the rally after the card without changing state", () => {
    const m = matchWith("bandeja");
    const preview = previewPlay(m, "t-0");
    // +1 card pressure, +2 from Velez's power (first attack card this rally).
    expect(preview?.home).toBe(previewRally(m).home + 1 + 2);
    expect(m.rally.pressure).toBe(0);
  });

  it("returns null for cards that cannot be played", () => {
    const m = { ...matchWith("porTres"), energy: { current: 1, max: 3, banked: 0, borrowed: 0 } };
    expect(previewPlay(m, "t-0")).toBeNull();
  });
});
