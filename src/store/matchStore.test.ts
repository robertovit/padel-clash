import { beforeEach, describe, expect, it } from "vitest";
import type { MatchState } from "@/types/game";
import { canPlayCard, endRally as engineEndRally, nextRally as engineNextRally, playCard } from "@/game";
import { newMatchState, selectBoard, useMatchStore } from "./matchStore";
import { useSettingsStore } from "./settingsStore";

describe("match store", () => {
  beforeEach(() => useMatchStore.getState().newMatch(11));

  it("selects, plays and updates energy", () => {
    const { match, toggleSelect } = useMatchStore.getState();
    const card = match.deck.hand.find((c) => c.def.cost > 0 && c.def.cost <= match.energy.current);
    expect(card).toBeDefined();
    toggleSelect(card!.uid);
    expect(useMatchStore.getState().selectedUid).toBe(card!.uid);
    useMatchStore.getState().playSelected();
    const after = useMatchStore.getState();
    expect(after.selectedUid).toBeNull();
    expect(after.match.energy.current).toBeLessThan(match.energy.current);
    expect(after.match.deck.hand.some((c) => c.uid === card!.uid)).toBe(false);
  });

  it("explains why an unaffordable card cannot be played", () => {
    const store = useMatchStore.getState();
    useMatchStore.setState({ match: { ...store.match, energy: { current: 0, max: 4, banked: 0, borrowed: 0 } } });
    const card = store.match.deck.hand.find((c) => c.def.cost > 0)!;
    useMatchStore.getState().play(card.uid);
    expect(useMatchStore.getState().notice?.text).toBe("Not enough energy.");
  });

  it("ends the rally, shows the result, then deals the next rally on request", () => {
    useMatchStore.getState().endRally();
    let s = useMatchStore.getState();
    expect(s.lastResult?.rally).toBe(1);
    expect(s.match.rally.phase).toBe("resolved");
    s.finishReplay();
    useMatchStore.getState().nextRally();
    s = useMatchStore.getState();
    expect(s.match.rally).toMatchObject({ number: 2, phase: "planning" });
  });
});

describe("rally replay", () => {
  beforeEach(() => useMatchStore.getState().newMatch(11));

  it("freezes the board and locks input until the replay finishes", () => {
    const before = useMatchStore.getState().match;
    useMatchStore.getState().endRally();
    const s = useMatchStore.getState();
    expect(s.replay?.before).toBe(before);
    expect(selectBoard(s)).toBe(before);

    // Input is ignored while the rally plays back.
    const card = s.match.deck.hand[0]!;
    s.play(card.uid);
    s.endRally();
    expect(useMatchStore.getState().match).toBe(s.match);

    // Next rally is also blocked during the replay.
    s.nextRally();
    expect(useMatchStore.getState().match).toBe(s.match);

    s.finishReplay();
    const done = useMatchStore.getState();
    expect(done.replay).toBeNull();
    expect(selectBoard(done)).toBe(done.match);
    expect(done.match.rally).toMatchObject({ number: 1, phase: "resolved" });
  });

  it("records callouts for the played card", () => {
    const { match } = useMatchStore.getState();
    const card = match.deck.hand.find((c) => c.def.cost <= match.energy.current && c.def.effects.length > 0)!;
    useMatchStore.getState().play(card.uid);
    expect(useMatchStore.getState().lastPlay?.items.length).toBeGreaterThan(0);
  });
});

describe("rally presentation does not touch the game", () => {
  /** Plays a fixed script of inputs through the store; returns every resolved board. */
  function run(playback: "full" | "quick") {
    useSettingsStore.getState().update({ playback });
    useMatchStore.getState().newMatch(4242);
    const boards: MatchState[] = [];
    for (let r = 0; r < 25 && !useMatchStore.getState().match.score.winner; r++) {
      // Commit the first two affordable cards on even rallies, save on odd ones.
      for (let k = 0; k < (r % 2 ? 0 : 2); k++) {
        const { match } = useMatchStore.getState();
        const card = match.deck.hand.find((c) => canPlayCard(match, c.uid).ok);
        if (card) useMatchStore.getState().play(card.uid);
      }
      useMatchStore.getState().endRally();
      boards.push(useMatchStore.getState().match);
      useMatchStore.getState().finishReplay();
      useMatchStore.getState().nextRally();
    }
    return boards;
  }

  it("gives identical match states with the full playback and the quick replay", () => {
    const full = run("full");
    const quick = run("quick");
    expect(full.length).toBeGreaterThan(10);
    expect(full).toEqual(quick);
  });

  it("matches the pure engine played with the same inputs (recording commits changes nothing)", () => {
    const boards = run("full");
    let state = newMatchState(4242);
    boards.forEach((board, r) => {
      for (let k = 0; k < (r % 2 ? 0 : 2); k++) {
        const card = state.deck.hand.find((c) => canPlayCard(state, c.uid).ok);
        if (card) state = playCard(state, card.uid);
      }
      state = engineEndRally(state).state;
      expect(board).toEqual(state);
      state = engineNextRally(state);
    });
  });

  it("records one commit step per played card and hands them to the replay", () => {
    useMatchStore.getState().newMatch(4242);
    const { match } = useMatchStore.getState();
    const card = match.deck.hand.find((c) => canPlayCard(match, c.uid).ok)!;
    useMatchStore.getState().play(card.uid);
    expect(useMatchStore.getState().commits.map((c) => c.uid)).toEqual([card.uid]);
    useMatchStore.getState().endRally();
    expect(useMatchStore.getState().replay?.commits.map((c) => c.uid)).toEqual([card.uid]);
    useMatchStore.getState().finishReplay();
    useMatchStore.getState().nextRally();
    expect(useMatchStore.getState().commits).toEqual([]);
  });
});
