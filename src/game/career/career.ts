import type { OpponentProfile, TournamentDef, TournamentInfo, TournamentRound } from "@/types/game";
import { nextFloat } from "@/utils/random";

/**
 * Career (tournament run) progression. Pure functions over a small state;
 * the app store wraps them. One loss ends the run; winning the last round
 * makes you champion. Between two rounds the run travels a short branching
 * map leg: two stops, three lanes, and each stop is a Clinic (learn a card –
 * pick 1 of 3), a Coach (remove a card) or Training (upgrade a card, one per
 * leg). Every stop can be skipped. The map, match seeds and offers derive from the run
 * seed, so a run is reproducible.
 */
export type CareerStatus = "playing" | "champion" | "eliminated";

export interface RoundResult {
  roundId: string;
  won: boolean;
  /** Final set scores, home first (e.g. [[3, 1]]). */
  sets: [number, number][];
}

/** clinic: add 1 of 3 cards · coach: remove a card · training: upgrade a card. */
export type StopKind = "clinic" | "coach" | "training";

export interface MapStop {
  kind: StopKind;
  lane: number;
}

/** The map between a round and the next one: `columns[c][lane]`. */
export interface MapLeg {
  afterRoundId: string;
  columns: MapStop[][];
}

/** A stop taken on the map, and what came of it (card added, removed or trained; null = skipped). */
export interface StopRecord {
  leg: number;
  column: number;
  lane: number;
  kind: StopKind;
  card: string | null;
}

/** A stop being resolved. */
export type PendingStop = { kind: "clinic"; options: string[] } | { kind: "coach" } | { kind: "training" };

export interface CareerState {
  tournamentId: string;
  seed: number;
  /** Card ids of the run deck (library ids, trained cards end in "+"). */
  deck: string[];
  /** One leg per gap between rounds, generated with the run. */
  map: MapLeg[];
  /** The leg being travelled after a won round (null while a match is next); `lanes` = stops taken so far. */
  leg: { index: number; lanes: number[] } | null;
  /** The stop being resolved; matches can't start until the leg is done. */
  stop: PendingStop | null;
  /** Every stop taken this run, in order. */
  journal: StopRecord[];
  /** Opponent id per round, drawn with the run (round pools). */
  draw: string[];
  /** The player's first tournament (a gentler first draw). */
  debut: boolean;
  /** Index of the round to play next (or the one that ended the run). */
  roundIndex: number;
  results: RoundResult[];
  status: CareerStatus;
}

export const MAP_LANES = 3;
export const MAP_COLUMNS = 2;
/** The Coach won't cut the deck below this many cards. */
export const MIN_DECK = 8;
const KINDS: readonly StopKind[] = ["clinic", "coach", "training"];
const OTHER_COLUMN: readonly StopKind[] = ["clinic", "clinic", "coach"];

/** Cards offered at a Clinic. */
export const REWARD_OPTIONS = 3;

/** `debut`: the player's first tournament (rounds with a `debutOpponentId` use it). */
export function createCareer(def: TournamentDef, seed: number, deck: readonly string[] = [], debut = false): CareerState {
  return {
    tournamentId: def.info.id,
    seed,
    deck: [...deck],
    map: generateMap(def, seed),
    draw: drawOpponents(def, seed, debut),
    debut,
    leg: null,
    stop: null,
    journal: [],
    roundIndex: 0,
    results: [],
    status: "playing",
  };
}

/** Each round's opponent: seeded from its pool without repeats, else its fixed `opponentId`. */
export function drawOpponents(def: TournamentDef, seed: number, debut = false): string[] {
  let rng = (seed ^ 0x61c88647) >>> 0 || 1;
  const met = new Set<string>();
  const fixed = (r: TournamentDef["rounds"][number]) => (debut && r.debutOpponentId) || (r.pool ? null : r.opponentId);
  // Fixed opponents are reserved first, so a pool never takes the final boss.
  for (const r of def.rounds) {
    const id = fixed(r);
    if (id) met.add(id);
  }
  return def.rounds.map((round): string => {
    const set = fixed(round);
    if (set) return set;
    const left = (round.pool ?? []).filter((id) => !met.has(id));
    const roll = nextFloat(rng);
    rng = roll.state;
    const drawn = left[Math.floor(roll.value * left.length)] ?? round.opponentId;
    met.add(drawn);
    return drawn;
  });
}

/** The opponent id of a round in this run. */
export const opponentIdOf = (def: TournamentDef, career: CareerState, index: number): string =>
  career.draw[index] ?? def.rounds[index]?.opponentId ?? "";

/**
 * One Training per leg (it is the strongest stop – measured, BALANCING.md):
 * its column holds Clinic, Coach and Training, the other column two Clinics
 * and a Coach, in seeded lane orders. Lanes connect to the same or a
 * neighbouring lane.
 */
export function generateMap(def: TournamentDef, seed: number): MapLeg[] {
  let rng = (seed ^ 0x2f6b9d43) >>> 0 || 1;
  const roll = () => {
    const r = nextFloat(rng);
    rng = r.state;
    return r.value;
  };
  const shuffled = (kinds: readonly StopKind[]) => {
    const left = [...kinds];
    const order: StopKind[] = [];
    while (left.length) order.push(left.splice(Math.floor(roll() * left.length), 1)[0]!);
    return order.map((kind, lane) => ({ kind, lane }));
  };
  return def.rounds.slice(0, -1).map((round) => {
    const trainingColumn = Math.floor(roll() * MAP_COLUMNS);
    return {
      afterRoundId: round.id,
      columns: Array.from({ length: MAP_COLUMNS }, (_, c) => shuffled(c === trainingColumn ? KINDS : OTHER_COLUMN)),
    };
  });
}

/** The round being played next, or null when the run is over. */
export function currentRound(def: TournamentDef, career: CareerState): TournamentRound | null {
  return career.status === "playing" ? (def.rounds[career.roundIndex] ?? null) : null;
}

/** Deterministic, distinct match seed per round of a run (never 0). */
export function roundSeed(career: CareerState, roundIndex = career.roundIndex): number {
  return (Math.imul(career.seed ^ 0x9e3779b9, 2654435761) + Math.imul(roundIndex + 1, 0x85ebca6b)) >>> 0 || 1;
}

/** Tournament info as the match sees it: this round's name and format. */
export function roundInfo(def: TournamentDef, round: TournamentRound): TournamentInfo {
  return { ...def.info, round: round.name, format: round.format ?? def.info.format };
}

export interface MatchSetup {
  seed: number;
  tournament: TournamentInfo;
  opponent: OpponentProfile;
  /** Card ids of the run deck. */
  deck: readonly string[];
}

/** Everything needed to start the current round's match. Throws on unknown opponents (data error). */
export function matchSetup(def: TournamentDef, career: CareerState, opponents: Readonly<Record<string, OpponentProfile>>): MatchSetup | null {
  const round = currentRound(def, career);
  if (!round || career.leg || career.stop) return null;
  const id = opponentIdOf(def, career, career.roundIndex);
  const opponent = opponents[id];
  if (!opponent) throw new Error(`Unknown opponent "${id}" in round "${round.id}"`);
  return { seed: roundSeed(career), tournament: roundInfo(def, round), opponent: inForm(opponent, round.form ?? 0), deck: career.deck };
}

/** The opponent as they play this round: `form` threat added to every shot (content, not a rule). */
export function inForm(opponent: OpponentProfile, form: number): OpponentProfile {
  if (!form) return opponent;
  return { ...opponent, moves: opponent.moves.map((m) => ({ ...m, pressure: m.pressure + form })) };
}

/**
 * Record the current round's result: advance onto the map leg to the next
 * round, win the tournament, or end the run.
 */
export function recordResult(def: TournamentDef, career: CareerState, won: boolean, sets: [number, number][]): CareerState {
  const round = currentRound(def, career);
  if (!round || career.leg || career.stop) return career;
  const results = [...career.results, { roundId: round.id, won, sets }];
  if (!won) return { ...career, results, status: "eliminated" };
  const last = career.roundIndex >= def.rounds.length - 1;
  if (last) return { ...career, results, status: "champion" };
  const leg = career.map[career.roundIndex] ? { index: career.roundIndex, lanes: [] } : null;
  return { ...career, results, roundIndex: career.roundIndex + 1, leg };
}

/** Lanes the next stop can be taken in: any lane first, then the same or a neighbouring lane. */
export function reachableLanes(career: CareerState): number[] {
  if (!career.leg || career.stop) return [];
  const from = career.leg.lanes.at(-1);
  return Array.from({ length: MAP_LANES }, (_, lane) => lane).filter((lane) => from === undefined || Math.abs(lane - from) <= 1);
}

/** The stop at the current column of the leg in `lane`, if any. */
export function stopAt(career: CareerState, lane: number): MapStop | null {
  if (!career.leg) return null;
  return career.map[career.leg.index]?.columns[career.leg.lanes.length]?.[lane] ?? null;
}

/** Take the stop in `lane` (must be reachable). A Clinic draws its offer from `pool`. */
export function chooseStop(career: CareerState, lane: number, pool: readonly string[]): CareerState {
  const stop = stopAt(career, lane);
  if (!stop || !reachableLanes(career).includes(lane)) return career;
  const leg = { ...career.leg!, lanes: [...career.leg!.lanes, lane] };
  const pending: PendingStop =
    stop.kind === "clinic" ? { kind: "clinic", options: rewardOptions(career, pool, REWARD_OPTIONS, leg.lanes.length - 1) } : { kind: stop.kind };
  return { ...career, leg, stop: pending };
}

/** Cards the Coach may remove (none once the deck is at the minimum). */
export const removable = (career: CareerState): string[] => (career.deck.length > MIN_DECK ? unique(career.deck) : []);
/** Cards Training may upgrade: library cards in the deck that are not trained yet. */
export const trainable = (career: CareerState, canUpgrade: (id: string) => boolean): string[] => unique(career.deck).filter(canUpgrade);

/**
 * Resolve the pending stop with a card id, or null to skip it. Clinic: add one
 * of the offered cards. Coach: remove one copy. Training: replace one copy with
 * `upgrade(id)` (pass the data layer's upgrade mapping). Invalid choices are ignored.
 */
export function resolveStop(career: CareerState, cardId: string | null, upgrade: (id: string) => string | null = () => null): CareerState {
  const { stop, leg } = career;
  if (!stop || !leg) return career;
  let deck = career.deck;
  if (cardId !== null) {
    if (stop.kind === "clinic") {
      if (!stop.options.includes(cardId)) return career;
      deck = [...deck, cardId];
    } else if (stop.kind === "coach") {
      if (!removable(career).includes(cardId)) return career;
      deck = without(deck, cardId);
    } else {
      const trained = upgrade(cardId);
      const at = deck.indexOf(cardId);
      if (!trained || at < 0) return career;
      deck = deck.map((id, i) => (i === at ? trained : id));
    }
  }
  const column = leg.lanes.length - 1;
  const record: StopRecord = { leg: leg.index, column, lane: leg.lanes[column]!, kind: stop.kind, card: cardId };
  const done = leg.lanes.length >= (career.map[leg.index]?.columns.length ?? 0);
  return { ...career, deck, stop: null, leg: done ? null : leg, journal: [...career.journal, record] };
}

const unique = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) === i);
function without(deck: readonly string[], id: string): string[] {
  const at = deck.indexOf(id);
  return deck.filter((_, i) => i !== at);
}

/** Distinct card ids drawn from `pool` for a Clinic (deterministic per run, round and stop). */
export function rewardOptions(career: CareerState, pool: readonly string[], count = REWARD_OPTIONS, stop = 0): string[] {
  const left = [...new Set(pool)];
  const picked: string[] = [];
  let rng = (roundSeed(career) ^ 0x5bd1e995 ^ Math.imul(stop, 0x27d4eb2d)) >>> 0 || 1;
  while (picked.length < count && left.length) {
    const roll = nextFloat(rng);
    rng = roll.state;
    picked.push(left.splice(Math.floor(roll.value * left.length), 1)[0]!);
  }
  return picked;
}

/** The round that comes after `round`, if any (for "advance to the …" texts). */
export function nextRound(def: TournamentDef, round: TournamentRound): TournamentRound | null {
  const i = def.rounds.findIndex((r) => r.id === round.id);
  return i >= 0 ? (def.rounds[i + 1] ?? null) : null;
}
