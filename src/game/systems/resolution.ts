import type { MatchState, RallyBreakdown, RallyFactor, RallyResult, TeamId } from "@/types/game";
import { getStacks } from "@/game/rules/statuses";
import { ATTRIBUTE_LABELS, RALLY_CONFIG, fatigueGrace, teamAttribute, type RallyConfig } from "@/game/rules/rallyConfig";
import { nextFloat, nextInt } from "@/utils/random";

/** Kept for UI code that talks about "modifiers". */
export type RallyModifier = RallyFactor;

export const VARIANCE_MAX = RALLY_CONFIG.varianceMax;

/**
 * Everything except the base pressure/threat that changes a side's total:
 * statuses, positioning, matchups, player attributes and fatigue.
 */
export function rallyModifiers(state: MatchState, config: RallyConfig = RALLY_CONFIG): RallyFactor[] {
  const { rally, statuses, fatigue } = state;
  const kind = rally.intent.move.kind;
  const mods: RallyFactor[] = [];
  const add = (team: TeamId, label: string, amount: number, reason: string) => {
    if (amount !== 0) mods.push({ team, label, amount, reason });
  };

  // Statuses
  add("home", "Momentum", config.momentumPerStack * getStacks(statuses.home, "momentum"), "you rode your momentum");
  add("away", "Rival momentum", config.momentumPerStack * getStacks(statuses.away, "momentum"), "they rode their momentum");
  add("home", "Rivals exposed", config.exposedPerStack * getStacks(statuses.away, "exposed"), "you exploited the rivals' exposed position");
  add("away", "You are exposed", config.exposedPerStack * getStacks(statuses.home, "exposed"), "they exploited your exposed position");

  // Big points: the rivals raise their level.
  if (rally.stakes.level !== "normal") {
    add("away", rally.stakes.label ?? "Big point", config.bigPoint.rivalThreat, "they raised their level on the big point");
  }

  // Positioning
  if (rally.positions.home === "net") add("home", "Holding the net", config.netBonus, "you controlled the net");
  add("away", "Your guard", -rally.guard, `your guard absorbed ${rally.guard} of their threat`);
  for (const m of config.matchups) {
    if (!m.shots.includes(kind)) continue;
    if (m.homeAt && m.homeAt !== rally.positions.home) continue;
    if (m.rivalAt && m.rivalAt !== rally.positions.away) continue;
    add(m.team, m.label, m.amount, m.reason);
  }

  // Player attributes: the rival hitter's shot skill vs. the home receiver's answer.
  const hitter = playerByRole(state, "away", rally.intent.hitter);
  const shotAttr = config.shotAttribute[kind];
  const hitterEdge = hitter.attributes[shotAttr] - config.attributeBaseline;
  add(
    "away",
    `${hitter.shortName} ${ATTRIBUTE_LABELS[shotAttr]}`,
    hitterEdge,
    hitterEdge > 0 ? `${hitter.name}'s ${ATTRIBUTE_LABELS[shotAttr]} gave the shot extra bite` : `${hitter.name} lacked ${ATTRIBUTE_LABELS[shotAttr]}`,
  );
  const receiver = playerByRole(state, "home", rally.receiver);
  const receiveAttr = config.receiveAttribute[rally.positions.home];
  const receiverEdge = receiver.attributes[receiveAttr] - config.attributeBaseline;
  add(
    "home",
    `${receiver.shortName} ${ATTRIBUTE_LABELS[receiveAttr]}`,
    receiverEdge,
    receiverEdge > 0 ? `${receiver.name}'s ${ATTRIBUTE_LABELS[receiveAttr]} handled the ball` : `${receiver.name} struggled with ${ATTRIBUTE_LABELS[receiveAttr]}`,
  );

  // Card types played this rally bring in the team's best finisher / placer, once each.
  const homePlayers = state.home.players;
  const usedAttrs = new Set(rally.played.map((c) => config.cardTypeAttribute[c.def.type]).filter((a) => a !== undefined));
  for (const attr of usedAttrs) {
    const best = homePlayers.reduce((a, b) => (b.attributes[attr] > a.attributes[attr] ? b : a));
    const edge = best.attributes[attr] - config.attributeBaseline;
    add(
      "home",
      `${best.shortName} ${ATTRIBUTE_LABELS[attr]}`,
      edge,
      edge > 0 ? `${best.name}'s ${ATTRIBUTE_LABELS[attr]} made the shot count` : `the team lacked ${ATTRIBUTE_LABELS[attr]}`,
    );
  }

  // Answers: cards that read the rivals pay off only against the shot they actually play.
  const switched = rally.intent.move.id !== rally.plan.move.id;
  const answers = new Map<string, { pressure: number; guard: number }>();
  for (const card of rally.played) {
    for (const effect of card.def.effects) {
      if (effect.kind !== "answer") continue;
      if (!effect.vs.some((t) => (t === "switch" ? switched : t === kind))) continue;
      const a = answers.get(card.def.name) ?? { pressure: 0, guard: 0 };
      a.pressure += effect.pressure ?? 0;
      a.guard += effect.guard ?? 0;
      answers.set(card.def.name, a);
    }
  }
  const shotName = rally.intent.move.name.toLowerCase();
  for (const [name, a] of answers) {
    add("home", `${name} answers`, a.pressure, `${name} was the right answer to their ${shotName}`);
    add("away", `${name} reads it`, -a.guard, `${name} read their ${shotName}`);
  }

  // Big points test composure (team mental).
  if (rally.stakes.level !== "normal") {
    const composure = (team: TeamId) => teamAttribute(teamPlayers(state, team), "mental") - config.attributeBaseline;
    add("home", "Composure", composure("home"), composure("home") > 0 ? "you kept your nerve" : "nerves got to you");
    add("away", "Rival composure", composure("away"), composure("away") > 0 ? "they kept their nerve" : "nerves got to them");
  }

  // Fatigue above the team's grace (base + stamina) costs pressure (home) or threat (rivals).
  const tired = (team: TeamId) => {
    const grace = fatigueGrace(teamAttribute(teamPlayers(state, team), "stamina"), config);
    return Math.max(0, fatigue[team] - grace) * config.fatiguePenalty;
  };
  add("home", "Fatigue", -tired("home"), "fatigue slowed you down");
  add("away", "Rival fatigue", -tired("away"), "their legs were heavy");
  return mods;
}

const teamPlayers = (state: MatchState, team: TeamId) => (team === "home" ? state.home.players : state.opponent.team.players);

function playerByRole(state: MatchState, team: TeamId, role: "drive" | "reves") {
  const players = teamPlayers(state, team);
  return players.find((p) => p.role === role) ?? players[0];
}

/** Base contributions: card pressure and the rival shot's threat. */
function baseFactors(state: MatchState): RallyFactor[] {
  const { pressure, threat, intent } = state.rally;
  return [
    { team: "home", label: "Card pressure", amount: pressure, reason: `you generated ${pressure} pressure` },
    { team: "away", label: intent.move.name, amount: threat, reason: `their ${intent.move.name.toLowerCase()} carried ${threat} threat` },
  ];
}

const sumFor = (factors: readonly RallyFactor[], team: TeamId) =>
  factors.filter((f) => f.team === team).reduce((total, f) => total + f.amount, 0);

const clampTotal = (base: number, bonuses: number, variance: number) => Math.max(0, base + bonuses + variance);

export interface RallyPreview {
  home: number;
  away: number;
  modifiers: RallyFactor[];
  /** Probability (0..1) that home wins with the current cards. */
  winChance: number;
}

/** Deterministic forecast of the rally, used by the clash meter and panel. */
export function previewRally(state: MatchState, config: RallyConfig = RALLY_CONFIG): RallyPreview {
  const modifiers = rallyModifiers(state, config);
  const homeBonus = sumFor(modifiers, "home");
  const awayBonus = sumFor(modifiers, "away");
  const { pressure, threat } = state.rally;

  // Both sides roll 0..varianceMax uniformly; ties are a coin flip.
  let wins = 0;
  let outcomes = 0;
  for (let h = 0; h <= config.varianceMax; h++) {
    for (let a = 0; a <= config.varianceMax; a++) {
      const ht = clampTotal(pressure, homeBonus, h);
      const at = clampTotal(threat, awayBonus, a);
      wins += ht > at ? 1 : ht === at ? 0.5 : 0;
      outcomes++;
    }
  }
  return {
    home: clampTotal(pressure, homeBonus, 0),
    away: clampTotal(threat, awayBonus, 0),
    modifiers,
    winChance: wins / outcomes,
  };
}

/** Resolution without the response record (the engine adds it). */
export type ResolvedRally = Omit<RallyResult, "response" | "cause">;

/** Final totals for given rolls (same clamping as `resolveRally`); used to explain outcomes. */
export function totalsWithRolls(state: MatchState, homeRoll: number, awayRoll: number, config: RallyConfig = RALLY_CONFIG) {
  const modifiers = rallyModifiers(state, config);
  return {
    home: clampTotal(state.rally.pressure, sumFor(modifiers, "home"), homeRoll),
    away: clampTotal(state.rally.threat, sumFor(modifiers, "away"), awayRoll),
  };
}

export interface ResolutionRoll {
  result: ResolvedRally;
  rngState: number;
}

/** Resolve the rally: base + modifiers + a seeded roll per side. Higher total wins the point. */
export function resolveRally(state: MatchState, config: RallyConfig = RALLY_CONFIG): ResolutionRoll {
  const modifiers = rallyModifiers(state, config);
  const factors = [...baseFactors(state), ...modifiers];
  const homeRoll = nextInt(state.rngState, 0, config.varianceMax);
  const awayRoll = nextInt(homeRoll.state, 0, config.varianceMax);
  let rngState = awayRoll.state;

  const side = (base: number, team: TeamId, variance: number): RallyBreakdown => {
    const bonuses = sumFor(modifiers, team);
    return { pressure: base, bonuses, variance, total: clampTotal(base, bonuses, variance) };
  };
  const home = side(state.rally.pressure, "home", homeRoll.value);
  const away = side(state.rally.threat, "away", awayRoll.value);

  let winner: TeamId;
  if (home.total === away.total) {
    const flip = nextFloat(rngState);
    rngState = flip.state;
    winner = flip.value < 0.5 ? "home" : "away";
  } else {
    winner = home.total > away.total ? "home" : "away";
  }

  // Did the rolls change the outcome compared to the rolls-free totals?
  const homeFlat = home.total - home.variance;
  const awayFlat = away.total - away.variance;
  const flatWinner: TeamId | null = homeFlat === awayFlat ? null : homeFlat > awayFlat ? "home" : "away";
  const decidedByLuck = flatWinner !== winner;

  return {
    result: {
      rally: state.rally.number,
      winner,
      home,
      away,
      factors,
      decidedByLuck,
      summary: summarize(state, winner, home.total, away.total),
      explanation: explainOutcome(winner, factors, decidedByLuck),
    },
    rngState,
  };
}

function summarize(state: MatchState, winner: TeamId, home: number, away: number): string {
  if (winner === "home") {
    const finisher = state.rally.played.at(-1)?.def.name;
    return `${finisher ? `${finisher} breaks through` : "Rivals miss"}, ${home} vs ${away}.`;
  }
  return `${state.rally.intent.move.name} wins it, ${away} vs ${home}.`;
}

/**
 * Build the explanation from the factors that actually helped the winner:
 * their own positive contributions and the penalties that hurt the loser.
 */
export function explainOutcome(winner: TeamId, factors: readonly RallyFactor[], decidedByLuck: boolean): string {
  const helped = factors
    .filter((f) => (f.team === winner ? f.amount > 0 : f.amount < 0))
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .slice(0, 3)
    .map((f) => f.reason);

  const subject = winner === "home" ? "Your team won the point" : "The rivals won the point";
  const luck = decidedByLuck ? (winner === "home" ? ", with a lucky bounce" : ", helped by a lucky bounce") : "";
  if (helped.length === 0) return `${subject} on a lucky bounce.`;
  return `${subject} because ${joinClauses(helped)}${luck}.`;
}

function joinClauses(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
