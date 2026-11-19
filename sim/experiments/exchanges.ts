/**
 * Exchanges prototype: a point is built from several exchanges instead of one
 * card commit. Each exchange resolves with the production `endRally` (plan,
 * response, formula); its margin moves an **initiative** marker, and the point
 * ends when the marker reaches ±target. Only the exchange that ends the point
 * keeps endRally's scoring; earlier exchanges keep the RNG and the board and
 * play on. Simulation only – `src/` is untouched.
 *
 *   npm run sim:audit -- --parts exchanges [--variants a,b] [--matches N]
 */
import type { CourtZone, MatchState, OpponentProfile, RallyResult } from "@/types/game";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { COSTA_LIMA_OPEN } from "@/data/tournaments/tournaments";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { STARTER_DECK, buildDeck } from "@/data/cards/starterDeck";
import { createMatch, endRally, getStacks, nextRally, tacticalOutlook } from "@/game";
import { clearStatus } from "@/game/rules/statuses";
import { habitsOf } from "@/game/rules/habits";
import { RALLY_CONFIG } from "@/game/rules/rallyConfig";
import { HAND_SIZE } from "@/game/rules/energy";
import { chooseIntent } from "@/game/systems/rivalAI";
import { drawCards } from "@/game/systems/deck";
import { GREEDY, PLAN_FOLLOWER, READER, RANDOM, readoutValue, saver, searchBest, type Strategy } from "../strategies";
import { CURRENT_MODEL } from "../models";
import { runMatch } from "../runner";

export interface ExchangeRules {
  id: string;
  label: string;
  /** Initiative needed to win the point. */
  target: number;
  /** Initiative the serving team starts with (padel: the serve + the net). */
  serveStart: number;
  /** Initiative moved by an exchange won by `margin` (absolute, rolls included). */
  step: (margin: number) => number;
  /** Energy regained at the start of each later exchange (capped at `energyCap`); "full" = the rally's base energy again. */
  regen: number | "full";
  /** Energy ceiling inside a point. */
  energyCap: number;
  /** Cards drawn at the start of each later exchange; "refill" = back up to the hand size. */
  draw: number | "refill";
  /** Fatigue both teams pick up per later exchange. */
  fatigue: number;
  /** Positions follow the exchange (lob pushes the net team back, a won exchange retakes the net). */
  reposition: boolean;
  /** Safety cap: after this many exchanges the next one decides. */
  cap: number;
  /** Rival move pressure × this (an exchange is one shot, not a whole point). */
  threatScale: number;
}

/** Signed initiative step from a signed margin (home − rival); 0 keeps the rally neutral. */
const bands = (edges: readonly number[]) => (m: number) => Math.sign(m) * edges.filter((e) => Math.abs(m) >= e).length;
/** Production margins run about ±15: a no-card exchange loses by 7–17, a full commit wins by 1–8. */
const WIDE = bands([3, 7, 11]);
const MID = bands([2, 6, 10]);

const base = { target: 3, serveStart: 0, step: WIDE, regen: 2, energyCap: 5, draw: 2, fatigue: 0, reposition: true, cap: 8, threatScale: 1 } as const;

export const EXCHANGE_RULES: readonly ExchangeRules[] = [
  { ...base, id: "full", label: "Full energy + hand each exchange", regen: "full", draw: "refill" },
  { ...base, id: "budget", label: "Point budget: +2 energy, +2 cards" },
  { ...base, id: "lean", label: "Point budget: +1 energy, +1 card", regen: 1, draw: 1 },
  { ...base, id: "mid", label: "Budget, narrower neutral band", step: MID },
  { ...base, id: "serve", label: "Budget, server starts +1", serveStart: 1 },
  { ...base, id: "tiring", label: "Budget + 1 fatigue per exchange", fatigue: 1 },
  { ...base, id: "static", label: "Budget, no repositioning", reposition: false },
  { ...base, id: "s70", label: "Threat ×0.7, budget", threatScale: 0.7 },
  { ...base, id: "s70-lean", label: "Threat ×0.7, lean", threatScale: 0.7, regen: 1, draw: 1 },
  { ...base, id: "s55-lean", label: "Threat ×0.55, lean", threatScale: 0.55, regen: 1, draw: 1 },
  { ...base, id: "s70-mid", label: "Threat ×0.7, budget, narrow band", threatScale: 0.7, step: MID },
  { ...base, id: "s60-mid-lean", label: "Threat ×0.6, lean, narrow band", threatScale: 0.6, regen: 1, draw: 1, step: MID },
];

/** The opponent with every move's pressure scaled (one exchange = one shot). */
export function scaledOpponent(opponent: OpponentProfile, k: number): OpponentProfile {
  if (k === 1) return opponent;
  return { ...opponent, moves: opponent.moves.map((mv) => ({ ...mv, pressure: Math.round(mv.pressure * k) })) };
}

/** Where the home team stands for the next exchange. */
function nextHomeZone(planned: MatchState, result: RallyResult, margin: number): CourtZone {
  const zone = planned.rally.positions.home;
  const won = result.winner === "home";
  if (!won && result.response.actual === "lob" && zone === "net") return "baseline";
  if (won && zone !== "net" && margin >= 2) return "net";
  if (!won && zone === "net" && margin >= 3) return "mid";
  return zone;
}

/** The board for the next exchange of the same point: same hand (minus played), fresh rival shot. */
function nextExchange(planned: MatchState, resolved: MatchState, result: RallyResult, margin: number, rules: ExchangeRules): MatchState {
  const homeZone = rules.reposition ? nextHomeZone(planned, result, Math.abs(margin)) : planned.rally.positions.home;
  const cap = RALLY_CONFIG.maxFatigue;
  const fatigue = { home: Math.min(cap, planned.fatigue.home + rules.fatigue), away: Math.min(cap, planned.fatigue.away + rules.fatigue) };
  const statuses = { home: clearStatus(planned.statuses.home, "exposed"), away: clearStatus(planned.statuses.away, "exposed") };
  const roll = chooseIntent(
    planned.opponent,
    { homeZone, stakes: planned.rally.stakes, homeFatigue: fatigue.home, awayFatigue: fatigue.away, homeMomentum: getStacks(statuses.home, "momentum"), habits: habitsOf(planned.habits) },
    resolved.rngState,
  );
  const kept = { ...planned.deck, discard: [...planned.deck.discard, ...planned.rally.played] };
  const draws = rules.draw === "refill" ? Math.max(0, HAND_SIZE - kept.hand.length) : rules.draw;
  const drawn = drawCards(kept, draws, roll.rngState);
  const { intent } = roll;
  const regained = rules.regen === "full" ? Math.max(planned.energy.current, planned.energy.max) : Math.min(rules.energyCap, planned.energy.current + rules.regen);
  return {
    ...planned,
    rngState: drawn.rngState,
    deck: drawn.deck,
    energy: { ...planned.energy, current: regained },
    fatigue,
    statuses,
    rally: {
      ...planned.rally,
      pressure: 0,
      guard: 0,
      threat: intent.move.pressure,
      positions: { home: homeZone, away: intent.move.zone },
      plan: intent,
      intent,
      receiver: intent.hitter,
      receiverSwapped: false,
      played: [],
      log: [],
      outcome: null,
    },
  };
}

export interface ExchangeMatch {
  won: boolean;
  points: number;
  exchanges: number[];
  /** Points that ended on a single big exchange from neutral. */
  oneShot: number;
  margins: number[];
}

export function runExchangeMatch(strategy: Strategy, opponent: OpponentProfile, seed: number, rules: ExchangeRules): ExchangeMatch {
  const decide = strategy.create(seed, CURRENT_MODEL);
  let m = createMatch({ seed, tournament: COSTA_LIMA_OPEN, home: HOME_TEAM, opponent: scaledOpponent(opponent, rules.threatScale), deck: buildDeck(STARTER_DECK) });
  const exchanges: number[] = [];
  const margins: number[] = [];
  let oneShot = 0;
  while (!m.score.winner && exchanges.length < 300) {
    let initiative = m.score.server === "home" ? rules.serveStart : -rules.serveStart;
    let count = 0;
    for (;;) {
      const planned = decide(m);
      const out = endRally(planned);
      if (!out.result) throw new Error("exchange did not resolve");
      const margin = out.result.home.total - out.result.away.total;
      margins.push(margin);
      const step = rules.step(margin);
      initiative += step;
      count++;
      const over = Math.abs(initiative) >= rules.target;
      // endRally scored the exchange's winner. That is the point winner when this exchange ends the point
      // (the step points the winner's way) or at the cap (the last exchange decides).
      if ((over && Math.sign(step) === (out.result.winner === "home" ? 1 : -1)) || count >= rules.cap) {
        if (count === 1) oneShot++;
        m = nextRally(out.state);
        break;
      }
      m = nextExchange(planned, out.state, out.result, margin, rules);
    }
    exchanges.push(count);
  }
  return { won: m.score.winner === "home", points: exchanges.length, exchanges, oneShot, margins };
}

const pad = (s: string, n: number) => s.padEnd(n);
const pct = (x: number) => `${Math.round(x * 100)} %`.padStart(4);

/**
 * Reader that knows exchanges: the margin matters (it moves the initiative), and
 * energy left is worth something for the next exchange of the same point.
 */
export const EXCHANGE_READER: Strategy = {
  id: "exchange-reader",
  label: "Reader, exchange-aware",
  description: "Reader's UI-word value plus the forecast margin (initiative) and a little for energy kept for the next exchange.",
  create: () => (state) => searchBest(state, (s) => readoutValue(s) + 0.03 * tacticalOutlook(s).margin + 0.04 * s.energy.current),
};

const PROFILES: Strategy[] = [RANDOM, GREEDY, saver(), PLAN_FOLLOWER, READER, EXCHANGE_READER];

export function exchanges(matches: number, seed: number, ids?: string[]) {
  const opponents = ["tide-breakers", "stone-wall", "brisa-norte"].map((id) => OPPONENTS_BY_ID[id]!);
  const variants = ids ? EXCHANGE_RULES.filter((r) => ids.includes(r.id)) : EXCHANGE_RULES;
  console.log(`\n── Exchanges prototype · ${matches} matches per cell · 1 set to 4, starter deck`);
  console.log("Win = match win rate. Ex/pt = exchanges per point. 1-ex = points over in one exchange. Ex/match = decisions per match.");
  // Baseline: production rules, one decision per point.
  console.log(`\n${pad("Production (1 exchange)", 34)}${opponents.map((o) => pad(o.team.name, 14)).join("")}Ex/match`);
  for (const p of PROFILES) {
    let total = 0;
    const rates = opponents.map((o) => {
      let w = 0;
      for (let i = 0; i < matches; i++) {
        const r = runMatch(p, o, seed + i);
        if (r.won) w++;
        total += r.rallies.length;
      }
      return w / matches;
    });
    console.log(`  ${pad(p.label, 32)}${rates.map((r) => pad(pct(r), 14)).join("")}${(total / (matches * opponents.length)).toFixed(0)}`);
  }
  for (const rules of variants) {
    console.log(`\n${pad(rules.label, 34)}${opponents.map((o) => pad(o.team.name, 14)).join("")}${pad("Ex/pt", 7)}${pad("1-ex", 6)}${pad("1/2/3/4/5+ exchanges", 24)}${pad("Ex/match", 9)}${pad("Points", 8)}Neutral ex`);
    for (const p of PROFILES) {
      const all: number[] = [];
      const margins: number[] = [];
      let points = 0;
      let oneShot = 0;
      const rates = opponents.map((o) => {
        let w = 0;
        for (let i = 0; i < matches; i++) {
          const r = runExchangeMatch(p, o, seed + i, rules);
          if (r.won) w++;
          all.push(...r.exchanges);
          margins.push(...r.margins);
          points += r.points;
          oneShot += r.oneShot;
        }
        return w / matches;
      });
      const share = (f: (n: number) => boolean) => all.filter(f).length / all.length;
      const dist = [1, 2, 3, 4].map((n) => share((x) => x === n)).concat(share((x) => x >= 5));
      const cells = matches * opponents.length;
      console.log(
        `  ${pad(p.label, 32)}${rates.map((r) => pad(pct(r), 14)).join("")}${pad((all.reduce((a, b) => a + b, 0) / all.length).toFixed(2), 7)}${pad(pct(share((x) => x === 1)), 6)}${pad(dist.map((d) => Math.round(d * 100)).join("/"), 24)}${pad((all.reduce((a, b) => a + b, 0) / cells).toFixed(0), 9)}${pad((points / cells).toFixed(0), 8)}${pct(margins.filter((x) => rules.step(x) === 0).length / margins.length)}`,
      );
      void oneShot;
    }
  }
}
