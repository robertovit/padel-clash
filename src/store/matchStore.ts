import { create } from "zustand";
import type { MatchState, OpponentProfile, RallyResult, TournamentInfo } from "@/types/game";
import { answerHints, canPlayCard, createMatch, endRally, nextRally, playCard } from "@/game";
import type { PlayFeedback } from "@/game";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { OPPONENTS } from "@/data/opponents/rivals";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { isDeckCardId } from "@/data/cards/upgrades";
import { randomSeed } from "@/utils/random";
import { logEntry, startTrace, type PlaytestEntry, type RallyTrace } from "./playtestLog";
import { commitStep, type CommitStep } from "@/features/rally/commitStep";

/** A resolved rally being played back on screen before the next one is shown. */
export interface RallyReplay {
  /** Board as it was when End Rally was pressed. */
  before: MatchState;
  /** The resolved board (the same object as `match` right after End Rally). */
  after: MatchState;
  result: RallyResult;
  /** What each card played this rally did, in order (for the rally presentation). */
  commits: CommitStep[];
}

/**
 * UI-facing store. It holds the engine state plus purely visual state
 * (selection, hover, feedback, replay) and delegates every rule to the engine.
 */
export interface MatchStore {
  match: MatchState;
  selectedUid: string | null;
  /** Card under the pointer – drives the forecast preview. */
  hoveredUid: string | null;
  lastResult: RallyResult | null;
  /** While set, the screen plays back the rally and input is locked. */
  replay: RallyReplay | null;
  /** Card plays of the rally being planned, as engine state diffs (presentation only). */
  commits: CommitStep[];
  /** Callouts for the most recent card play. */
  lastPlay: { id: number; items: PlayFeedback[] } | null;
  /** Short feedback message, e.g. why a card cannot be played. */
  notice: { id: number; text: string } | null;
  /** Seed of the current match (playtest log, `?seed=`). */
  seed: number;
  /** Playtest log of this match (docs/PLAYTEST.md) and the trace of the rally being planned. */
  log: PlaytestEntry[];
  trace: RallyTrace;

  select: (uid: string | null) => void;
  toggleSelect: (uid: string) => void;
  hover: (uid: string | null) => void;
  playSelected: () => void;
  play: (uid: string) => void;
  /** Resolve the rally (planning → resolved). */
  endRally: () => void;
  finishReplay: () => void;
  /** Deal the next rally (resolved → planning). */
  nextRally: () => void;
  /** Quick match (playtests, "Play again" outside a career). */
  newMatch: (seed?: number) => void;
  /** Start a specific match (career rounds). */
  startMatch: (setup: MatchSetupInput) => void;
}

export interface MatchSetupInput {
  seed: number;
  tournament?: TournamentInfo;
  opponent?: OpponentProfile;
  /** Card ids of the deck (career run deck); default: the starter deck. Unknown ids are ignored. */
  deck?: readonly string[];
}

/** New match. Without an explicit opponent the seed decides it (quick match: even → Tide Breakers, odd → Stone Wall). */
export function newMatchState(setup: MatchSetupInput | number = randomSeed()): MatchState {
  const { seed, tournament, opponent, deck } = typeof setup === "number" ? { seed: setup } : setup;
  return createMatch({
    seed,
    tournament: tournament ?? COSTA_LIMA_OPEN,
    home: HOME_TEAM,
    opponent: opponent ?? OPPONENTS[seed % OPPONENTS.length] ?? OPPONENTS[0]!,
    deck: buildDeck(deck ? deck.filter(isDeckCardId) : STARTER_DECK),
  });
}

/** `?seed=N` in the URL: a fixed quick match (playtests) instead of the career. */
export const urlSeed = (): number | null => {
  const param = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("seed") : null;
  const n = param === null ? NaN : Number(param);
  return Number.isInteger(n) && n > 0 ? n : null;
};


/** The state the screen should show: the frozen board during a replay, else the live match. */
export const selectBoard = (s: MatchStore): MatchState => s.replay?.before ?? s.match;

/** Card whose effect the forecast should preview (hover wins over selection). */
export const selectPreviewUid = (s: MatchStore): string | null => s.hoveredUid ?? s.selectedUid;

let feedbackId = 0;
const notice = (text: string) => ({ id: ++feedbackId, text });

const firstSeed = urlSeed() ?? randomSeed();
const firstMatch = newMatchState(firstSeed);

export const useMatchStore = create<MatchStore>()((set, get) => ({
  match: firstMatch,
  seed: firstSeed,
  log: [],
  trace: startTrace(firstMatch),
  selectedUid: null,
  hoveredUid: null,
  lastResult: null,
  replay: null,
  commits: [],
  lastPlay: null,
  notice: null,

  select: (uid) => set({ selectedUid: uid }),

  toggleSelect: (uid) => {
    const { replay, match } = get();
    if (replay || match.rally.phase !== "planning") return;
    set((s) => ({ selectedUid: s.selectedUid === uid ? null : uid }));
  },

  hover: (uid) => set({ hoveredUid: uid }),

  playSelected: () => {
    const uid = get().selectedUid;
    if (uid) get().play(uid);
  },

  play: (uid) => {
    const { match, replay } = get();
    if (replay) return;
    const check = canPlayCard(match, uid);
    if (!check.ok) {
      set({ notice: notice(check.reason), selectedUid: uid });
      return;
    }
    const next = playCard(match, uid);
    const tagged = answerHints(match)[uid] ? [...get().trace.tagged, match.deck.hand.find((c) => c.uid === uid)!.def.id] : get().trace.tagged;
    // Callouts come from the engine's rally log, so UI and rules always agree.
    const event = next.rally.log.at(-1);
    const step = commitStep(match, next, uid);
    set({
      match: next,
      commits: step ? [...get().commits, step] : get().commits,
      selectedUid: null,
      hoveredUid: null,
      notice: null,
      lastPlay: { id: ++feedbackId, items: event?.kind === "card" ? (event.callouts ?? []) : [] },
      trace: { ...get().trace, tagged },
    });
  },

  endRally: () => {
    const { match, replay } = get();
    if (replay) return;
    const outcome = endRally(match);
    if (!outcome.result) return;
    set({
      match: outcome.state,
      log: [...get().log, logEntry(get().trace, match, outcome.result)],
      lastResult: outcome.result,
      replay: { before: match, after: outcome.state, result: outcome.result, commits: get().commits },
      selectedUid: null,
      hoveredUid: null,
      notice: null,
      lastPlay: null,
    });
  },

  finishReplay: () => set({ replay: null }),

  nextRally: () => {
    const { match, replay } = get();
    if (replay) return;
    const next = nextRally(match);
    if (next === match) return;
    set({ match: next, commits: [], selectedUid: null, hoveredUid: null, notice: null, lastPlay: null, trace: startTrace(next) });
  },

  newMatch: (requested) => get().startMatch({ seed: requested ?? randomSeed() }),

  startMatch: (setup) => {
    const { seed } = setup;
    const match = newMatchState(setup);
    set({
      match,
      seed,
      log: [],
      trace: startTrace(match),
      selectedUid: null,
      hoveredUid: null,
      lastResult: null,
      replay: null,
      commits: [],
      lastPlay: null,
      notice: null,
    });
  },
}));
