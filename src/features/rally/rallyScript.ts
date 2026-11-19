import type {
  CardDefinition,
  CourtZone,
  MatchState,
  PerTeam,
  PlayerRole,
  RallyCause,
  RallyResult,
  RivalMove,
  TeamId,
} from "@/types/game";
import type { CommitStep } from "./commitStep";
import { finishingStroke, type Stroke } from "./strokes";

/**
 * The rally presentation as data: an ordered list of beats, each built only
 * from what the engine produced (the board at End Rally, the resolved board,
 * the result and the recorded card plays). Pure – no React, no timers – so it
 * can be tested against simulated rallies.
 */

export type BeatKind = "read" | "commit" | "response" | "decisive" | "tally" | "result";

export interface Beat {
  kind: BeatKind;
  /** Seconds from the start of the playback. */
  start: number;
  duration: number;
  /** Commit beats: index into `script.commits`. */
  step?: number;
}

export interface Board {
  positions: PerTeam<CourtZone>;
  receiver: PlayerRole;
}

export interface ReadTag {
  card: string;
  /** What the card reads, e.g. "lob" or "switch". */
  reads: string;
  /** Did the answer pay off against the actual shot (its factor is in the result)? */
  paid: boolean;
}

export type Decisive =
  /** Home won: the receiver meets the ball and the finishing stroke wins it. */
  | { kind: "winner"; finisher: CardDefinition | null; stroke: Stroke }
  /** Home won without a card: the rivals miss. */
  | { kind: "miss" }
  /** Home lost: the shot beats the receiver. `saved` = nothing was committed. */
  | { kind: "beaten"; saved: boolean };

export interface TallyRow {
  label: string;
  amount: number;
  tone: "card" | "base" | "factor" | "roll" | "floor";
}

export interface TallySide {
  rows: TallyRow[];
  total: number;
}

export interface RallyScript {
  rally: number;
  stakes: string | null;
  beats: Beat[];
  total: number;
  /** The board when the rally was dealt (before any card moved anyone). */
  start: Board;
  commits: CommitStep[];
  /** The board facing the actual shot (after every card and the response). */
  final: Board;
  plan: { move: RivalMove; hitter: PlayerRole };
  actual: { move: RivalMove; hitter: PlayerRole; switched: boolean; read: string | null };
  guard: number;
  readTags: ReadTag[];
  decisive: Decisive;
  bounce: boolean;
  winner: TeamId;
  cause: RallyCause;
  tally: Record<TeamId, TallySide>;
  captions: Record<Exclude<BeatKind, "commit">, { big: string; small: string }> & { commit: { big: string; small: string }[] };
}

export interface ScriptInput {
  /** The board at End Rally. */
  before: MatchState;
  /** The resolved board (`endRally(before).state`). */
  after: MatchState;
  result: RallyResult;
  /** Recorded card plays in order; may be empty or missing (falls back to `before.rally.played`). */
  commits?: readonly CommitStep[];
}

/** Base durations in seconds at normal speed. */
export const BEAT_TIME = {
  read: 0.5,
  commit: 0.5,
  /** All commit beats together never take longer than this. */
  commitsMax: 1.6,
  commitMin: 0.3,
  response: 0.8,
  decisive: 0.95,
  tally: 1.15,
  result: 0.9,
} as const;

const ZONE_WORD: Record<CourtZone, string> = { net: "at the net", mid: "at mid court", baseline: "at the baseline" };
const lower = (s: string) => s.toLowerCase();

export function buildRallyScript({ before, after, result, commits: recorded }: ScriptInput, pace = 1): RallyScript {
  const played = before.rally.played;
  // Use the recorded steps only if they match what the engine says was played.
  const commits =
    recorded && recorded.length === played.length && recorded.every((c, i) => c.uid === played[i]?.uid) ? [...recorded] : played.map(fallbackStep(before));

  const start: Board = commits[0] ? commits[0].from : { positions: before.rally.positions, receiver: before.rally.receiver };
  const final: Board = { positions: after.rally.positions, receiver: after.rally.receiver };
  const won = result.winner === "home";
  const { response } = result;

  const readTags: ReadTag[] = commits
    .filter((c) => c.reads.length > 0)
    .map((c) => ({
      card: c.def.name,
      reads: c.reads.join(" / "),
      paid: result.factors.some(
        (f) => (f.team === "home" && f.label === `${c.def.name} answers` && f.amount > 0) || (f.team === "away" && f.label === `${c.def.name} reads it` && f.amount < 0),
      ),
    }));

  const finish = finishingStroke(played.map((c) => c.def));
  const decisive: Decisive = won
    ? played.length > 0
      ? { kind: "winner", finisher: finish.def, stroke: finish.stroke }
      : { kind: "miss" }
    : { kind: "beaten", saved: played.length === 0 };

  // Timeline
  const commitEach = commits.length ? Math.max(BEAT_TIME.commitMin, Math.min(BEAT_TIME.commit, BEAT_TIME.commitsMax / commits.length)) : 0;
  const beats: Beat[] = [];
  let t = 0;
  const push = (kind: BeatKind, duration: number, step?: number) => {
    beats.push({ kind, start: t, duration: duration * pace, ...(step === undefined ? {} : { step }) });
    t += duration * pace;
  };
  push("read", BEAT_TIME.read);
  commits.forEach((_, i) => push("commit", commitEach, i));
  push("response", BEAT_TIME.response);
  push("decisive", BEAT_TIME.decisive);
  push("tally", BEAT_TIME.tally);
  push("result", BEAT_TIME.result);

  const hitterName = (role: PlayerRole) => after.opponent.team.players.find((p) => p.role === role)?.shortName ?? "Rival";
  const actualMove = after.rally.intent.move;
  const finisherName = decisive.kind === "winner" ? decisive.finisher?.name : undefined;

  return {
    rally: before.rally.number,
    stakes: before.rally.stakes.label,
    beats,
    total: t,
    start,
    commits,
    final,
    plan: { move: before.rally.plan.move, hitter: before.rally.plan.hitter },
    actual: { move: actualMove, hitter: response.hitter, switched: response.switched, read: response.reads[0] ?? null },
    guard: before.rally.guard,
    readTags,
    decisive,
    bounce: result.decidedByLuck,
    winner: result.winner,
    cause: result.cause,
    tally: tallyOf(result, commits),
    captions: {
      read: {
        big: `Rally ${before.rally.number}${before.rally.stakes.label ? ` · ${before.rally.stakes.label}` : ""}`,
        small: `You ${ZONE_WORD[start.positions.home]} · ${hitterName(before.rally.plan.hitter)} lines up the ${lower(before.rally.plan.move.name)}`,
      },
      commit: commits.map((c) => ({ big: c.def.name, small: c.callouts.map((x) => x.text).join(" · ") || "Played" })),
      response: response.switched
        ? { big: `Switch → ${response.actualName}`, small: response.reads[0] ?? `Not the ${lower(response.planName)}` }
        : { big: `They stick to it`, small: `${hitterName(response.hitter)} plays the ${lower(response.actualName)}` },
      decisive:
        decisive.kind === "winner"
          ? { big: `${finisherName ?? "Your return"} wins it`, small: decisive.stroke.caption }
          : decisive.kind === "miss"
            ? { big: "They miss", small: `The ${lower(response.actualName)} finds the net` }
            : { big: `${response.actualName} wins it`, small: decisive.saved ? "You let it go" : "It beats your receiver" },
      tally: { big: `${result.home.total} – ${result.away.total}`, small: won ? "Your side is higher" : "Their side is higher" },
      result: { big: won ? "Point" : "Lost", small: result.cause.text },
    },
  };
}

/** A commit step with no recorded deltas (only what the card itself says). */
const fallbackStep =
  (before: MatchState) =>
  (card: MatchState["rally"]["played"][number]): CommitStep => {
    const board = { positions: before.rally.positions, receiver: before.rally.receiver };
    const reads = card.def.effects.flatMap((e) => (e.kind === "answer" ? [...e.vs] : []));
    return { uid: card.uid, def: card.def, cost: card.def.cost, from: board, to: board, pressure: 0, guard: 0, reads, callouts: [] };
  };

/** How many modifier rows a side shows before the rest are summed up. */
const TALLY_ROWS = 3;

/**
 * The scorecard: every row is a real contribution from the result, and each
 * side's rows add up to its total. `factors` starts with the two base factors
 * (card pressure, shot threat) – see `resolveRally`.
 */
export function tallyOf(result: RallyResult, commits: readonly CommitStep[]): Record<TeamId, TallySide> {
  const modifiers = result.factors.slice(2);
  const side = (team: TeamId): TallySide => {
    const rows: TallyRow[] = [];
    const breakdown = result[team];
    if (team === "home") {
      const perCard = commits.filter((c) => c.pressure !== 0);
      const sum = perCard.reduce((n, c) => n + c.pressure, 0);
      if (perCard.length && sum === breakdown.pressure) perCard.forEach((c) => rows.push({ label: c.def.name, amount: c.pressure, tone: "card" }));
      else if (breakdown.pressure !== 0) rows.push({ label: "Card pressure", amount: breakdown.pressure, tone: "base" });
    } else {
      rows.push({ label: result.response.actualName, amount: breakdown.pressure, tone: "base" });
    }
    const mods = modifiers
      .filter((f) => f.team === team && f.amount !== 0)
      .map((f) => ({ ...f, label: f.label === "Your guard" ? guardLabel(commits) : f.label }))
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    mods.slice(0, TALLY_ROWS).forEach((f) => rows.push({ label: f.label, amount: f.amount, tone: "factor" }));
    const rest = mods.slice(TALLY_ROWS).reduce((n, f) => n + f.amount, 0);
    if (rest !== 0) rows.push({ label: "Other", amount: rest, tone: "factor" });
    if (breakdown.variance > 0) rows.push({ label: "Roll", amount: breakdown.variance, tone: "roll" });
    const shown = rows.reduce((n, r) => n + r.amount, 0);
    // Totals are floored at 0 by the resolver.
    if (shown !== breakdown.total) rows.push({ label: "Floor", amount: breakdown.total - shown, tone: "floor" });
    return { rows, total: breakdown.total };
  };
  return { home: side("home"), away: side("away") };
}

function guardLabel(commits: readonly CommitStep[]): string {
  const names = commits.filter((c) => c.guard > 0).map((c) => c.def.name);
  return names.length ? `Guard · ${names.join(", ")}` : "Your guard";
}

const ORDER: Record<BeatKind, number> = { read: 0, commit: 1, response: 2, decisive: 3, tally: 4, result: 5 };

export interface StageAt {
  kind: BeatKind;
  /** Has the playback reached this beat kind? */
  reached: (kind: BeatKind) => boolean;
  /** Commits whose effects are on the board (the current commit included). */
  shown: number;
  /** The commit being stamped right now, if any. */
  active: number | null;
  board: Board;
  /** The plan is still the plan (before the response). */
  showPlan: boolean;
  guard: number;
}

/** What the court shows at a beat (`done` = the resolved rally at rest). */
export function stageAt(script: RallyScript, index: number, done: boolean): StageAt {
  const beat = done ? undefined : script.beats[index];
  const kind: BeatKind = beat?.kind ?? "result";
  const n = script.commits.length;
  const shown = kind === "read" ? 0 : kind === "commit" ? (beat?.step ?? 0) + 1 : n;
  const board =
    ORDER[kind] >= ORDER.response ? script.final : shown > 0 ? script.commits[shown - 1]!.to : script.start;
  return {
    kind,
    reached: (k) => ORDER[kind] >= ORDER[k],
    shown,
    active: kind === "commit" ? (beat?.step ?? null) : null,
    board,
    showPlan: ORDER[kind] < ORDER.response,
    guard: script.commits.slice(0, shown).reduce((g, c) => g + c.guard, 0),
  };
}
