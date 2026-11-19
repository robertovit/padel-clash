import type {
  CardEffect,
  CardInstance,
  EffectCondition,
  MatchState,
  OpponentProfile,
  RallyEvent,
  RallyResult,
  RallyState,
  StatusEffect,
  Team,
  TeamId,
  TournamentInfo,
} from "@/types/game";
import { awardPoint, createScore, other, pointStakes } from "@/game/rules/scoring";
import { addStacks, clearStatus, getStacks } from "@/game/rules/statuses";
import { NO_HABITS, habitsOf, recordHabits } from "@/game/rules/habits";
import { HAND_SIZE, carriedEnergy, effectiveCost, energyForRally } from "@/game/rules/energy";
import { RALLY_CONFIG, type RallyConfig } from "@/game/rules/rallyConfig";
import { discardAll, drawCards } from "@/game/systems/deck";
import { describePlay } from "@/game/systems/feedback";
import { chooseIntent } from "@/game/systems/rivalAI";
import { resolveRally } from "@/game/systems/resolution";
import { rallyCause } from "@/game/systems/outcomeCause";
import { drawResponse, withRivalShot } from "@/game/systems/rivalResponse";
import { shuffle } from "@/utils/random";

/**
 * The match engine: pure functions from state to state.
 * React and the store never change MatchState in any other way.
 *
 * Rally flow:  startRally → planning ─playCard*─ endRally → resolved ─ nextRally → planning …
 * Invalid calls (wrong phase, unaffordable card, match over) return the state unchanged.
 */

export interface NewMatchOptions {
  seed: number;
  tournament: TournamentInfo;
  home: Team;
  opponent: OpponentProfile;
  deck: CardInstance[];
  config?: RallyConfig;
}

export function createMatch(options: NewMatchOptions): MatchState {
  const shuffled = shuffle(options.seed, options.deck);
  const base: MatchState = {
    rngState: shuffled.state,
    tournament: options.tournament,
    home: options.home,
    opponent: options.opponent,
    score: createScore("home"),
    // Placeholder rally, replaced by startRally below.
    rally: emptyRally(options.opponent),
    energy: { current: 0, max: 0, banked: 0, borrowed: 0 },
    fatigue: { home: 0, away: 0 },
    deck: { draw: shuffled.value, hand: [], discard: [] },
    statuses: { home: [], away: [] },
    history: [],
    habits: NO_HABITS,
  };
  return startRally(base, 1, options.config);
}

function emptyRally(opponent: OpponentProfile): RallyState {
  const move = opponent.moves[0];
  if (!move) throw new Error(`Opponent ${opponent.team.name} has no moves`);
  return {
    number: 0,
    stakes: { level: "normal", label: null, teams: [] },
    phase: "planning",
    turn: "home",
    pressure: 0,
    guard: 0,
    threat: move.pressure,
    positions: { home: "baseline", away: "baseline" },
    plan: { move, hitter: "drive", reasons: [] },
    intent: { move, hitter: "drive", reasons: [] },
    receiver: "drive",
    receiverSwapped: false,
    played: [],
    log: [],
    outcome: null,
  };
}

const logEvent = (rally: RallyState, event: Omit<RallyEvent, "id">): RallyEvent[] => [
  ...rally.log,
  { ...event, id: rally.log.length + 1 },
];

/**
 * Set up a fresh rally: clear the table, recover fatigue, refill energy,
 * deal a hand and reveal the rival intent.
 */
function startRally(state: MatchState, number: number, config: RallyConfig = RALLY_CONFIG): MatchState {
  // In padel the serving team follows the serve to the net.
  const serving = state.score.server;
  const homeZone = serving === "home" ? "net" : "baseline";
  const stakes = pointStakes(state.score, state.tournament.format);
  const recover = (f: number) => Math.max(0, f - config.fatigueRecovery);
  const fatigue = { home: recover(state.fatigue.home), away: recover(state.fatigue.away) };
  const intentRoll = chooseIntent(
    state.opponent,
    { homeZone, stakes, homeFatigue: fatigue.home, awayFatigue: fatigue.away, homeMomentum: getStacks(state.statuses.home, "momentum"), habits: habitsOf(state.habits) },
    state.rngState,
  );
  const cleared = discardAll(state.deck, state.rally.played);
  const drawn = drawCards(cleared, HAND_SIZE, intentRoll.rngState);
  // Energy is limited by the fatigue carried into this rally, which then recovers a little.
  // Unspent energy from the last rally is banked on top (capped).
  const max = energyForRally(state.fatigue.home);
  const banked = carriedEnergy(state.energy);
  const { intent } = intentRoll;
  const hitter = state.opponent.team.players.find((p) => p.role === intent.hitter);

  const rally: RallyState = {
    number,
    stakes,
    phase: "planning",
    turn: "home",
    pressure: 0,
    guard: 0,
    threat: intent.move.pressure,
    positions: { home: homeZone, away: intent.move.zone },
    plan: intent,
    intent,
    // Rival shots go cross-court, to the home player on the same side.
    receiver: intent.hitter,
    receiverSwapped: false,
    played: [],
    log: [],
    outcome: null,
  };
  rally.log = logEvent(rally, {
    kind: "start",
    team: serving,
    text: `${rally.stakes.label ? `${rally.stakes.label}! ` : ""}${serving === "home" ? "You serve" : "Rivals serve"}. ${hitter?.shortName ?? "Rival"} lines up ${withArticle(intent.move.name.toLowerCase())}.`,
  });

  return {
    ...state,
    rngState: drawn.rngState,
    deck: drawn.deck,
    energy: { current: max + banked, max, banked, borrowed: 0 },
    fatigue,
    rally,
  };
}

const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;

export type PlayCheck = { ok: true; cost: number } | { ok: false; reason: string };

export function canPlayCard(state: MatchState, uid: string): PlayCheck {
  if (state.score.winner) return { ok: false, reason: "The match is over." };
  if (state.rally.phase !== "planning") return { ok: false, reason: "The rally is over – start the next one." };
  const card = state.deck.hand.find((c) => c.uid === uid);
  if (!card) return { ok: false, reason: "That card is not in your hand." };
  const cost = effectiveCost(card, state.statuses.home);
  if (cost > state.energy.current) return { ok: false, reason: "Not enough energy." };
  return { ok: true, cost };
}

/** Play a card from hand. Invalid plays return the state unchanged. */
export function playCard(state: MatchState, uid: string, config: RallyConfig = RALLY_CONFIG): MatchState {
  const check = canPlayCard(state, uid);
  if (!check.ok) return state;
  const card = state.deck.hand.find((c) => c.uid === uid) as CardInstance;

  let next: MatchState = {
    ...state,
    // canPlayCard guarantees cost <= energy; clamp anyway so energy can never go negative.
    energy: { ...state.energy, current: Math.max(0, state.energy.current - check.cost) },
    deck: { ...state.deck, hand: state.deck.hand.filter((c) => c.uid !== uid) },
    rally: { ...state.rally, played: [...state.rally.played, card] },
  };
  // Focus is spent by the first card it discounts.
  if (card.def.cost > 0 && getStacks(next.statuses.home, "focus") > 0) {
    next = { ...next, statuses: { ...next.statuses, home: clearStatus(next.statuses.home, "focus") } };
  }
  for (const effect of card.def.effects) next = applyEffect(next, effect, config);

  const callouts = describePlay(state, next, check.cost);
  return {
    ...next,
    rally: {
      ...next.rally,
      log: logEvent(next.rally, {
        kind: "card",
        team: "home",
        text: `${card.def.name}${callouts.length ? `: ${callouts.map((c) => c.text).join(", ")}` : ""}.`,
        callouts,
      }),
    },
  };
}

function applyEffect(state: MatchState, effect: CardEffect, config: RallyConfig): MatchState {
  const { rally } = state;
  switch (effect.kind) {
    case "pressure":
    case "guard": {
      if (!conditionMet(state, effect.condition)) return state;
      return { ...state, rally: { ...rally, [effect.kind]: rally[effect.kind] + effect.amount } };
    }
    case "energy": {
      const current = Math.max(0, state.energy.current + effect.amount);
      const borrowed = state.energy.borrowed + (effect.temporary ? effect.amount : 0);
      return { ...state, energy: { ...state.energy, current, borrowed } };
    }
    case "answer":
      // Resolved against the rivals' actual shot in `resolution.ts`.
      return state;
    case "switchReceiver": {
      const receiver = rally.receiver === "drive" ? "reves" : "drive";
      return { ...state, rally: { ...rally, receiver, receiverSwapped: !rally.receiverSwapped } };
    }
    case "fatigue": {
      const team = targetTeam(effect.target);
      const value = Math.min(config.maxFatigue, Math.max(0, state.fatigue[team] + effect.amount));
      return { ...state, fatigue: { ...state.fatigue, [team]: value } };
    }
    case "draw": {
      const drawn = drawCards(state.deck, effect.amount, state.rngState);
      return { ...state, deck: drawn.deck, rngState: drawn.rngState };
    }
    case "move": {
      const team = targetTeam(effect.target);
      return { ...state, rally: { ...rally, positions: { ...rally.positions, [team]: effect.zone } } };
    }
    case "status": {
      const team = targetTeam(effect.target);
      return {
        ...state,
        statuses: { ...state.statuses, [team]: addStacks(state.statuses[team], effect.status, effect.stacks) },
      };
    }
  }
}

/** Effect conditions, read from the board when the card is played. */
export function conditionMet(state: MatchState, condition: EffectCondition | undefined): boolean {
  if (!condition) return true;
  const { positions, guard } = state.rally;
  if (condition.selfAt && positions.home !== condition.selfAt) return false;
  if (condition.rivalAt && positions.away !== condition.rivalAt) return false;
  if (condition.guardAtLeast !== undefined && guard < condition.guardAtLeast) return false;
  return true;
}

/** Cards are always played by the home team, so `self` is home. */
const targetTeam = (target: "self" | "rival"): TeamId => (target === "self" ? "home" : "away");

export function canEndRally(state: MatchState): boolean {
  return !state.score.winner && state.rally.phase === "planning";
}

export interface RallyOutcome {
  state: MatchState;
  result: RallyResult | null;
}

/**
 * Resolve the rally and score the point. The rally stays on the table in the
 * `resolved` phase (outcome visible, no more cards) until `nextRally`.
 */
export function endRally(state: MatchState, config: RallyConfig = RALLY_CONFIG): RallyOutcome {
  if (!canEndRally(state)) return { state, result: null };
  // Response: the rivals stick to their plan or react to what you committed (seeded).
  const drawn = drawResponse(state);
  const { option } = drawn;
  const facing = withRivalShot({ ...state, rngState: drawn.rngState }, option.move, option.hitter, option.reads);
  const resolved = resolveRally(facing, config);
  const { rngState } = resolved;
  const plan = state.rally.plan;
  const switched = !option.isPlan;
  const response: RallyResult["response"] = {
    plan: plan.move.kind,
    planName: plan.move.name,
    actual: option.move.kind,
    actualName: option.move.name,
    hitter: option.hitter,
    switched,
    probability: option.probability,
    reads: option.reads,
  };
  const result: RallyResult = {
    ...resolved.result,
    response,
    cause: rallyCause(state, { ...resolved.result, response }),
    explanation: switched
      ? `They switched from the ${plan.move.name.toLowerCase()} to ${withArticle(option.move.name.toLowerCase())}${option.reads[0] ? ` (${option.reads[0].replace(/\.$/, "").toLowerCase()})` : ""}. ${resolved.result.explanation}`
      : resolved.result.explanation,
  };
  const loser = other(result.winner);

  // Winning builds momentum (more on big points); losing a point loses it all.
  const gain = state.rally.stakes.level === "normal" ? 1 : config.bigPoint.momentumGain;
  const settle = (list: StatusEffect[], team: TeamId) => {
    const next = clearStatus(list, "exposed");
    return team === loser ? clearStatus(next, "momentum") : addStacks(next, "momentum", gain);
  };

  return {
    state: {
      ...state,
      rngState,
      score: awardPoint(state.score, state.tournament.format, result.winner),
      statuses: { home: settle(state.statuses.home, "home"), away: settle(state.statuses.away, "away") },
      history: [...state.history, result],
      habits: recordHabits(state.habits, state.rally, state.score.server === "home"),
      rally: {
        ...facing.rally,
        phase: "resolved",
        turn: null,
        outcome: result,
        log: logEvent(facing.rally, { kind: "resolve", team: result.winner, text: result.explanation }),
      },
    },
    result,
  };
}

export function canStartNextRally(state: MatchState): boolean {
  return !state.score.winner && state.rally.phase === "resolved";
}

/** Clear the resolved rally and deal the next one. */
export function nextRally(state: MatchState, config: RallyConfig = RALLY_CONFIG): MatchState {
  if (!canStartNextRally(state)) return state;
  return startRally(state, state.rally.number + 1, config);
}
