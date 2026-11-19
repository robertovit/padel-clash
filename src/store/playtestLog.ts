import type { MatchState, RallyCauseKind, RallyResult, RivalShotKind, StakesLevel } from "@/types/game";
import { carriedEnergy, describeSituation, tacticalOutlook, type OutlookBand, type TipKind } from "@/game";

/**
 * Playtest log: what the player saw and did each rally, for comparing real play
 * with the simulator (docs/PLAYTEST.md). Words and choices only – it records
 * the outlook band, never the exact probability.
 */
export interface PlaytestEntry {
  rally: number;
  stakes: StakesLevel;
  plan: RivalShotKind;
  /** Panel tip kind when the rally was dealt and when End Rally was pressed. */
  tipStart: TipKind;
  tipEnd: TipKind;
  energyStart: number;
  energyEnd: number;
  /** Energy carried into the next rally. */
  carried: number;
  cards: string[];
  /** Cards that carried an "Answers the likely …" tag when they were played. */
  tagged: string[];
  bandEnd: OutlookBand;
  actual: RivalShotKind;
  switched: boolean;
  won: boolean;
  cause: RallyCauseKind;
  /** Seconds from the rally being dealt to End Rally. */
  seconds: number;
}

/** Per-rally trace collected while the player plans. */
export interface RallyTrace {
  startedAt: number;
  tipStart: TipKind;
  energyStart: number;
  tagged: string[];
}

export const startTrace = (state: MatchState, now = Date.now()): RallyTrace => ({
  startedAt: now,
  tipStart: describeSituation(state).tipKind,
  energyStart: state.energy.current,
  tagged: [],
});

export function logEntry(trace: RallyTrace, planned: MatchState, result: RallyResult, now = Date.now()): PlaytestEntry {
  return {
    rally: planned.rally.number,
    stakes: planned.rally.stakes.level,
    plan: planned.rally.plan.move.kind,
    tipStart: trace.tipStart,
    tipEnd: describeSituation(planned).tipKind,
    energyStart: trace.energyStart,
    energyEnd: planned.energy.current,
    carried: carriedEnergy(planned.energy),
    cards: planned.rally.played.map((c) => c.def.id),
    tagged: trace.tagged,
    bandEnd: tacticalOutlook(planned).band,
    actual: result.response.actual,
    switched: result.response.switched,
    won: result.winner === "home",
    cause: result.cause.kind,
    seconds: Math.round((now - trace.startedAt) / 100) / 10,
  };
}

/** Summary a playtester can send back, plus the raw rallies. */
export function exportLog(seed: number, final: MatchState, entries: readonly PlaytestEntry[]) {
  const n = Math.max(1, entries.length);
  return {
    version: 1,
    seed,
    opponent: final.opponent.team.name,
    archetype: final.opponent.archetype,
    won: final.score.winner === "home",
    sets: final.score.setHistory,
    rallies: entries.length,
    summary: {
      minutes: Math.round(entries.reduce((t, e) => t + e.seconds, 0) / 6) / 10,
      secondsPerRally: Math.round((10 * entries.reduce((t, e) => t + e.seconds, 0)) / n) / 10,
      pointsWon: entries.filter((e) => e.won).length / n,
      carriedPerRally: entries.reduce((t, e) => t + e.carried, 0) / n,
      cardsPerRally: entries.reduce((t, e) => t + e.cards.length, 0) / n,
      noCardRallies: entries.filter((e) => e.cards.length === 0).length / n,
      tipsAtEnd: countBy(entries.map((e) => e.tipEnd)),
      causes: countBy(entries.map((e) => `${e.won ? "won" : "lost"}:${e.cause}`)),
    },
    entries,
  };
}

const countBy = (xs: string[]) => xs.reduce<Record<string, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {});

/** End-of-match statistics for the player: counts only, no probabilities. */
export interface MatchStats {
  pointsWon: number;
  pointsLost: number;
  bigWon: number;
  bigPlayed: number;
  /** Rallies where no card was played. */
  savedRallies: number;
  /** Mean energy carried into the next rally. */
  carriedPerRally: number;
  lostTo: Partial<Record<RallyCauseKind, number>>;
  wonBy: Partial<Record<RallyCauseKind, number>>;
  /** Most played card ids with counts, most first (max 3). */
  mostPlayed: [string, number][];
  /** Cards played while tagged "Answers the likely …". */
  taggedPlays: number;
}

export function matchStats(entries: readonly PlaytestEntry[]): MatchStats {
  const count = <K extends string>(keys: K[]) => keys.reduce<Partial<Record<K, number>>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {});
  const plays = new Map<string, number>();
  for (const e of entries) for (const id of e.cards) plays.set(id, (plays.get(id) ?? 0) + 1);
  const big = entries.filter((e) => e.stakes !== "normal");
  return {
    pointsWon: entries.filter((e) => e.won).length,
    pointsLost: entries.filter((e) => !e.won).length,
    bigWon: big.filter((e) => e.won).length,
    bigPlayed: big.length,
    savedRallies: entries.filter((e) => e.cards.length === 0).length,
    carriedPerRally: entries.length ? entries.reduce((t, e) => t + e.carried, 0) / entries.length : 0,
    lostTo: count(entries.filter((e) => !e.won).map((e) => e.cause)),
    wonBy: count(entries.filter((e) => e.won).map((e) => e.cause)),
    mostPlayed: [...plays.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3),
    taggedPlays: entries.reduce((t, e) => t + e.tagged.length, 0),
  };
}
