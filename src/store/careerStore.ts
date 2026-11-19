import { create } from "zustand";
import type { TournamentDef } from "@/types/game";
import { chooseStop, createCareer, matchSetup, recordResult, resolveStop, type CareerState } from "@/game";
import { REWARD_POOL, STARTER_DECK } from "@/data/cards/starterDeck";
import { canUpgrade, upgradedId } from "@/data/cards/upgrades";
import { COSTA_LIMA_DRAW } from "@/data/tournaments/tournaments";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { randomSeed } from "@/utils/random";
import { urlSeed, useMatchStore } from "./matchStore";
import { useCoachStore } from "./coachStore";
import { exportLog } from "./playtestLog";
import type { MatchReport } from "@/playtest/report";

/**
 * App-level state above the match: which screen is up and the tournament run.
 * "quick" mode (a `?seed=` URL, used by playtests) skips the career and keeps a
 * single replayable match.
 */
export type AppMode = "career" | "quick";
export type Screen = "hub" | "match";

export interface CareerStore {
  mode: AppMode;
  def: TournamentDef;
  career: CareerState;
  screen: Screen;
  /** Start the current round's match. */
  playRound: () => void;
  /** Record the finished match and return to the hub (a win opens the map leg to the next round). */
  finishMatch: (won: boolean, sets: [number, number][]) => void;
  /** Take the map stop in this lane. */
  chooseStop: (lane: number) => void;
  /** Resolve the pending stop with a card (add / remove / train), or skip with null. */
  resolveStop: (cardId: string | null) => void;
  /** A fresh run of the tournament. */
  newRun: (seed?: number) => void;
  /** Playtest record of this run: every finished match's log, and when the run started. */
  runMatches: MatchReport[];
  runStartedAt: number;
}

const quick = urlSeed() !== null;
/** The player's first tournament in this browser: a gentler first draw (`debutOpponentId`). */
const isDebut = () => useCoachStore.getState().runsFinished === 0;
const upgrade = (id: string) => (canUpgrade(id) ? upgradedId(id) : null);

export const useCareerStore = create<CareerStore>()((set, get) => ({
  mode: quick ? "quick" : "career",
  def: COSTA_LIMA_DRAW,
  career: createCareer(COSTA_LIMA_DRAW, randomSeed(), STARTER_DECK, isDebut()),
  screen: quick ? "match" : "hub",
  runMatches: [],
  runStartedAt: Date.now(),

  playRound: () => {
    const { def, career } = get();
    const setup = matchSetup(def, career, OPPONENTS_BY_ID);
    if (!setup) return;
    useMatchStore.getState().startMatch(setup);
    set({ screen: "match" });
  },

  finishMatch: (won, sets) => {
    const { def, career } = get();
    const next = recordResult(def, career, won, sets);
    const m = useMatchStore.getState();
    const report: MatchReport = {
      round: def.rounds[career.roundIndex]?.name ?? "",
      opponent: m.match.opponent.id,
      seed: m.seed,
      won,
      sets,
      log: exportLog(m.seed, m.match, m.log),
    };
    // A finished tournament ends the debut: later runs get the full draw.
    if (next.status !== "playing" && career.status === "playing") useCoachStore.getState().finishRun();
    set({ career: next, screen: "hub", runMatches: [...get().runMatches, report] });
  },

  chooseStop: (lane) => set({ career: chooseStop(get().career, lane, REWARD_POOL) }),

  resolveStop: (cardId) => set({ career: resolveStop(get().career, cardId, upgrade) }),

  newRun: (seed) =>
    set({ career: createCareer(get().def, seed ?? randomSeed(), STARTER_DECK, isDebut()), screen: "hub", runMatches: [], runStartedAt: Date.now() }),
}));
