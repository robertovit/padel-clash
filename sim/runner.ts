import type { CardType, CourtZone, MatchFormat, MatchState, OpponentProfile, RallyCauseKind, RivalShotKind, StakesLevel, HabitId } from "@/types/game";
import { carriedEnergy, createMatch, getStacks, nextRally, playCard } from "@/game";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { habitsOf } from "@/game/rules/habits";
import { isDeckCardId } from "@/data/cards/upgrades";
import type { Strategy } from "./strategies";
import { CURRENT_MODEL, type RallyModel, type ResponseInfo } from "./models";

/** Everything recorded about one rally. */
export interface RallyRecord {
  stakes: StakesLevel;
  intent: RivalShotKind;
  energyStart: number;
  bankedStart: number;
  energyEnd: number;
  /** Energy carried into the next rally (capped bank). */
  carried: number;
  /** Card ids that were in hand at some point this rally (start hand + drawn), one entry per copy. */
  handIds: string[];
  cards: { id: string; type: CardType }[];
  /** Player habits established at rally start (what the Controller reads). */
  habits: HabitId[];
  /** Forecast win chance before any card, after each card, and at resolution. */
  chanceBefore: number;
  chanceAfterCard: number[];
  chanceFinal: number;
  zonesStart: { home: CourtZone; away: CourtZone };
  zonesEnd: { home: CourtZone; away: CourtZone };
  won: boolean;
  decidedByLuck: boolean;
  tie: boolean;
  /** Labels of the (up to 3) factors that decided the point for the winner. */
  reasons: string[];
  /** How the rivals actually responded (response models only). */
  response?: ResponseInfo;
  /** Momentum stacks at rally start (they apply to this rally's resolution). */
  momentumStart: { home: number; away: number };
  /** Final totals home − rival (rolls included). */
  margin: number;
  /** Net momentum contribution to the margin (home − rival). */
  momentumNet: number;
  /** The momentum difference alone decided the point: without it the result flips (or becomes a coin-flip tie). */
  decidedByMomentum: boolean;
  /** Games before the rally (current set) and whether the rally ended a game. */
  gamesStart: { home: number; away: number };
  endedGame: boolean;
  /** Outcome cause shown to the player. */
  cause: RallyCauseKind;
}

export interface MatchRecord {
  seed: number;
  won: boolean;
  rallies: RallyRecord[];
  /** Largest game deficit / lead the home team had at any point (within a set). */
  maxGameDeficit: number;
  maxGameLead: number;
}

const MAX_RALLIES = 400;

/** Normalise factor labels so player names and big-point kinds group together. */
const reasonKey = (label: string) =>
  label
    .replace(/^[A-ZÁÉÍÓÚÑ]{3,} (power|control|defense|movement)$/, "<player> $1")
    .replace(/^(Game|Break|Golden|Set|Match) point$/, "Big point");

/** Every card copy that was in hand during the rally: the start hand plus anything drawn. */
function seenCards(start: MatchState, planned: MatchState): string[] {
  const seen = new Map<string, string>();
  for (const c of [...start.deck.hand, ...planned.rally.played, ...planned.deck.hand]) seen.set(c.uid, c.def.id);
  return [...seen.values()];
}

/** Play one match with the production engine, letting the strategy choose cards. */
export function runMatch(
  strategy: Strategy,
  opponent: OpponentProfile,
  seed: number,
  model: RallyModel = CURRENT_MODEL,
  format?: MatchFormat,
  /** Card ids of the deck (career runs); default: the starter deck. */
  deckIds?: readonly string[],
): MatchRecord {
  const decide = strategy.create(seed, model);
  const chance = (s: MatchState) => model.evaluate(s).chance;
  const tournament = format ? { ...COSTA_LIMA_OPEN, format } : COSTA_LIMA_OPEN;
  let m: MatchState = createMatch({ seed, tournament, home: HOME_TEAM, opponent, deck: buildDeck(deckIds ? deckIds.filter(isDeckCardId) : STARTER_DECK) });
  const rallies: RallyRecord[] = [];
  let maxGameDeficit = 0;
  let maxGameLead = 0;

  while (!m.score.winner && rallies.length < MAX_RALLIES) {
    const start = m;
    const planned = decide(start);

    // Replay the chosen cards on the start state to record the forecast after each card.
    let walk = start;
    const chanceAfterCard: number[] = [];
    for (const card of planned.rally.played) {
      walk = playCard(walk, card.uid);
      chanceAfterCard.push(chance(walk));
    }

    const { state: resolved, result, response } = model.resolve(planned);
    const helped = result.factors
      .filter((f) => (f.team === result.winner ? f.amount > 0 : f.amount < 0))
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      .slice(0, 3)
      .map((f) => reasonKey(f.label));

    const momentumNet = result.factors.reduce(
      (t, f) => (f.label === "Momentum" ? t + f.amount : f.label === "Rival momentum" ? t - f.amount : t),
      0,
    );
    const margin = result.home.total - result.away.total;
    const gamesAfter = resolved.score.games.home + resolved.score.games.away + resolved.score.sets.home + resolved.score.sets.away;
    const gamesBefore = start.score.games.home + start.score.games.away + start.score.sets.home + start.score.sets.away;
    rallies.push({
      stakes: start.rally.stakes.level,
      intent: start.rally.intent.move.kind,
      energyStart: start.energy.current,
      bankedStart: start.energy.banked,
      energyEnd: planned.energy.current,
      carried: carriedEnergy(planned.energy),
      handIds: seenCards(start, planned),
      cards: planned.rally.played.map((c) => ({ id: c.def.id, type: c.def.type })),
      habits: habitsOf(start.habits),
      chanceBefore: chance(start),
      chanceAfterCard,
      chanceFinal: chance(planned),
      zonesStart: { ...start.rally.positions },
      zonesEnd: { ...planned.rally.positions },
      won: result.winner === "home",
      decidedByLuck: result.decidedByLuck,
      tie: result.home.total === result.away.total,
      reasons: helped,
      response,
      momentumStart: { home: getStacks(start.statuses.home, "momentum"), away: getStacks(start.statuses.away, "momentum") },
      margin,
      momentumNet,
      decidedByMomentum: margin !== 0 && Math.sign(momentumNet) === Math.sign(margin) && Math.abs(momentumNet) >= Math.abs(margin),
      gamesStart: { ...start.score.games },
      endedGame: gamesAfter !== gamesBefore || !!resolved.score.winner,
      cause: result.cause.kind,
    });
    const diff = resolved.score.games.home - resolved.score.games.away;
    maxGameDeficit = Math.max(maxGameDeficit, -diff);
    maxGameLead = Math.max(maxGameLead, diff);
    m = nextRally(resolved);
  }
  return { seed, won: m.score.winner === "home", rallies, maxGameDeficit, maxGameLead };
}

export interface SuiteOptions {
  model?: RallyModel;
  /** Override the match format (simulation only). */
  format?: MatchFormat;
  strategies: readonly Strategy[];
  opponents: readonly OpponentProfile[];
  matches: number;
  firstSeed: number;
}

export interface SuiteCell {
  strategy: Strategy;
  opponent: OpponentProfile;
  records: MatchRecord[];
}

/** Every strategy against every opponent on the same seeds. */
export function runSuite(options: SuiteOptions): SuiteCell[] {
  const cells: SuiteCell[] = [];
  for (const opponent of options.opponents) {
    for (const strategy of options.strategies) {
      const records: MatchRecord[] = [];
      for (let i = 0; i < options.matches; i++) records.push(runMatch(strategy, opponent, options.firstSeed + i, options.model, options.format));
      cells.push({ strategy, opponent, records });
    }
  }
  return cells;
}
