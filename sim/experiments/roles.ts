/**
 * Cards and roles milestone: are the new cards played, is any of them generic,
 * and does the best reward pick depend on the deck and the next opponent?
 * Everything resolves with the production engine (`runMatch`).
 */
import type { CardDefinition, OpponentProfile } from "@/types/game";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { CARDS, type CardId } from "@/data/cards/cards";
import { REWARD_POOL, STARTER_DECK } from "@/data/cards/starterDeck";
import { BIG_MATCH_FORMAT, COSTA_LIMA_DRAW, REGULAR_FORMAT } from "@/data/tournaments/tournaments";
import { opponentIdOf, createCareer, matchSetup, recordResult } from "@/game";
import { OPTIMAL, PLAN_FOLLOWER, READER, type Strategy } from "../strategies";
import { CURRENT_MODEL } from "../models";
import { draftOnly } from "../careerPolicy";
import { runMatch, type RallyRecord } from "../runner";

const pad = (s: string, n: number) => s.padEnd(n);
const pct = (x: number | null) => (x === null ? "  – " : `${Math.round(x * 100)} %`.padStart(4));
const name = (id: string) => CARDS[id as CardId]?.name ?? id;
const NEW_CARDS = REWARD_POOL.filter((id) => !STARTER_DECK.includes(id));
const BIG = BIG_MATCH_FORMAT;
const REGULAR = REGULAR_FORMAT;

/** Did the card's answer effect meet the rivals' actual shot? (null = no answer effect) */
function answerHit(def: CardDefinition, r: RallyRecord): boolean | null {
  const answer = def.effects.find((e) => e.kind === "answer");
  if (!answer || answer.kind !== "answer" || !r.response) return null;
  return answer.vs.some((v) => (v === "switch" ? r.response!.switched : v === r.response!.actual));
}

/** Play rate, situational spread and answer hits with the new cards in the deck (starter + one copy of each). */
function readiness(matches: number, seed: number, opponents: OpponentProfile[]) {
  console.log("\n── Readiness: starter deck + one copy of every new card (24 cards), 1 set to 4");
  const deck = [...STARTER_DECK, ...NEW_CARDS];
  const SHOTS = ["smash", "volley", "lob", "drive"] as const;
  for (const profile of [READER, OPTIMAL]) {
    for (const opponent of opponents) {
      const rallies: RallyRecord[] = [];
      for (let i = 0; i < matches; i++) rallies.push(...runMatch(profile, opponent, seed + i, CURRENT_MODEL, BIG, deck).rallies);
      console.log(`\n${profile.label} vs ${opponent.team.name}`);
      console.log(`${pad("Card", 14)}${pad("Role", 7)}${pad("Play", 6)}${SHOTS.map((k) => pad(`vs ${k}`, 9)).join("")}${pad("Spread", 8)}${pad("ΔFcst", 8)}Answer hit`);
      for (const id of Object.keys(CARDS) as CardId[]) {
        const def = CARDS[id];
        const inHand = (xs: RallyRecord[]) => xs.reduce((t, x) => t + x.handIds.filter((h) => h === id).length, 0);
        const played = (xs: RallyRecord[]) => xs.reduce((t, x) => t + x.cards.filter((c) => c.id === id).length, 0);
        const rate = (xs: RallyRecord[]) => (inHand(xs) >= 15 ? played(xs) / inHand(xs) : null);
        const byShot = SHOTS.map((k) => rate(rallies.filter((x) => x.intent === k)));
        const known = byShot.filter((x): x is number => x !== null);
        const deltas: number[] = [];
        for (const x of rallies) {
          x.cards.forEach((c, i) => {
            if (c.id === id) deltas.push(x.chanceAfterCard[i]! - (i === 0 ? x.chanceBefore : x.chanceAfterCard[i - 1]!));
          });
        }
        const withCard = rallies.filter((x) => x.cards.some((c) => c.id === id));
        const hits = withCard.map((x) => answerHit(def, x)).filter((h): h is boolean => h !== null);
        console.log(
          `${pad(def.name, 14)}${pad(def.role, 7)}${pad(pct(rate(rallies)), 6)}${byShot.map((x) => pad(pct(x), 9)).join("")}${pad(known.length > 1 ? pct(Math.max(...known) - Math.min(...known)) : "  – ", 8)}${pad(deltas.length ? `${((deltas.reduce((a, b) => a + b, 0) / deltas.length) * 100).toFixed(1)}pt` : "–", 8)}${hits.length ? pct(hits.filter(Boolean).length / hits.length) : "  – "}`,
        );
      }
    }
  }
}

export interface PickTable {
  /** Match win rate with deck + card, per card id (and "skip"). */
  byCard: Map<string, number>;
}

/**
 * The value of each reward in context: Reader's match win rate with the deck
 * plus that one card, on the same seeds (paired), against a given opponent.
 */
export function pickValues(profile: Strategy, opponent: OpponentProfile, deck: readonly string[], matches: number, seed: number, format = BIG, ids: readonly string[] = REWARD_POOL): PickTable {
  const win = (ids: readonly string[]) => {
    let w = 0;
    for (let i = 0; i < matches; i++) if (runMatch(profile, opponent, seed + i, CURRENT_MODEL, format, ids).won) w++;
    return w / matches;
  };
  const byCard = new Map<string, number>([["skip", win(deck)]]);
  for (const id of ids) byCard.set(id, win([...deck, id]));
  return { byCard };
}

function printPicks(label: string, table: PickTable) {
  const skip = table.byCard.get("skip")!;
  const rows = [...table.byCard.entries()].filter(([id]) => id !== "skip").sort((a, b) => b[1] - a[1]);
  const fmt = ([id, w]: [string, number]) => `${name(id)} ${w - skip >= 0 ? "+" : ""}${Math.round((w - skip) * 100)}`;
  const rank = (id: string) => rows.findIndex(([x]) => x === id) + 1;
  console.log(`${pad(label, 44)}skip ${pct(skip)} │ Víbora #${rank("vibora")}, Poach #${rank("poach")}`);
  console.log(`    ${rows.map(fmt).join(", ")}`);
}

/** Context picks: the same deck vs different opponents, and different decks vs the same opponent. */
function contexts(matches: number, seed: number) {
  console.log(`\n── Pick value in context (${READER.label}, ${matches} paired matches; pp of match wins vs skip)`);
  const stone = OPPONENTS_BY_ID["stone-wall"]!;
  const faro = OPPONENTS_BY_ID["faro-kings"]!;
  const tide = OPPONENTS_BY_ID["tide-breakers"]!;
  const glass = [...STARTER_DECK, "bloqueo"];
  const net = [...STARTER_DECK, "remate"];
  const tables: [string, PickTable][] = [
    ["Starter deck vs Stone Wall (Defender)", pickValues(READER, stone, STARTER_DECK, matches, seed)],
    ["Starter deck vs Faro Kings (Aggressor)", pickValues(READER, faro, STARTER_DECK, matches, seed)],
    ["Starter deck vs Tide Breakers (Aggressor)", pickValues(READER, tide, STARTER_DECK, matches, seed)],
    ["+Bloqueo (glass) vs Stone Wall", pickValues(READER, stone, glass, matches, seed)],
    ["+Remate (net) vs Stone Wall", pickValues(READER, stone, net, matches, seed)],
  ];
  for (const [label, t] of tables) printPicks(label, t);
  return new Map([
    ["stone-wall", tables[0]![1]],
    ["faro-kings", tables[1]![1]],
  ]);
}

/** Draft policies for career runs with the full reward pool. */
type Draft = { label: string; pick: (options: readonly string[], deck: readonly string[], next: OpponentProfile | undefined, seed: number) => string | null };

const OLD_PRIORITY = ["vibora", "poach", "wallRebound", "chiquita", "bandeja", "globo", "secondWind", "splitStep", "porTres", "callIt"];

function careerRuns(runs: number, seed: number, scouting: Map<string, PickTable>) {
  console.log(`\n── Career runs with the 20-card reward pool (${runs} runs per row)`);
  // "scout": picks the option that measured best against the next opponent (pick-value table for the starter
  // deck – a player who thinks about the next match); "generic": the old fixed priority (new cards last).
  const scoutValue = (id: string, next: OpponentProfile) => scouting.get(next.id)?.byCard.get(id) ?? 0;
  const drafts: Draft[] = [
    { label: "skip", pick: () => null },
    { label: "random", pick: (o, _d, _n, s) => o[s % o.length] ?? null },
    { label: "generic", pick: (o) => [...o].sort((a, b) => (OLD_PRIORITY.indexOf(a) + 1 || 99) - (OLD_PRIORITY.indexOf(b) + 1 || 99))[0] ?? null },
    { label: "scout", pick: (o, _d, n) => (n ? [...o].sort((a, b) => scoutValue(b, n) - scoutValue(a, n))[0] ?? null : null) },
  ];
  console.log(`${pad("Profile", 18)}${pad("Draft", 9)}${pad("SF", 7)}${pad("Final", 7)}${pad("Champion", 10)}${pad("Top pick share", 16)}Most taken`);
  for (const profile of [PLAN_FOLLOWER, READER]) {
    for (const draft of drafts) {
      const reached = [0, 0, 0];
      const won = [0, 0, 0];
      const taken = new Map<string, number>();
      let champions = 0;
      for (let i = 0; i < runs; i++) {
        let state = createCareer(COSTA_LIMA_DRAW, seed + i, STARTER_DECK);
        for (;;) {
          const nextRound = COSTA_LIMA_DRAW.rounds[state.roundIndex];
          const next = nextRound ? OPPONENTS_BY_ID[opponentIdOf(COSTA_LIMA_DRAW, state, state.roundIndex)] : undefined;
          state = draftOnly(state, (options) => {
            const pick = draft.pick(options, state.deck, next, seed + i + state.roundIndex);
            if (pick) taken.set(pick, (taken.get(pick) ?? 0) + 1);
            return pick;
          });
          const setup = matchSetup(COSTA_LIMA_DRAW, state, OPPONENTS_BY_ID);
          if (!setup) break;
          reached[state.roundIndex]!++;
          const record = runMatch(profile, setup.opponent, setup.seed, CURRENT_MODEL, setup.tournament.format ?? REGULAR, setup.deck);
          if (record.won) won[state.roundIndex]!++;
          state = recordResult(COSTA_LIMA_DRAW, state, record.won, []);
        }
        if (state.status === "champion") champions++;
      }
      const total = [...taken.values()].reduce((a, b) => a + b, 0);
      const sorted = [...taken.entries()].sort((x, y) => y[1] - x[1]);
      const share = total ? sorted[0]![1] / total : null;
      console.log(
        `${pad(profile.label, 18)}${pad(draft.label, 9)}${pad(pct(reached[1] ? won[1]! / reached[1]! : null), 7)}${pad(pct(reached[2] ? won[2]! / reached[2]! : null), 7)}${pad(pct(champions / runs), 10)}${pad(share === null ? "  – " : `${pct(share)} (${name(sorted[0]![0])})`, 16)}${sorted
          .slice(0, 4)
          .map(([id, n]) => `${name(id)} ${n}`)
          .join(", ") || "–"}`,
      );
    }
  }
  console.log("SF/Final = matches won / played in that round. scout = picks by a few paired test matches vs the next opponent; generic = the old Víbora > Poach … order, new cards last.");
}

/** Focused re-measure of the glass role (enabler and payoff) after a tuning change. */
function glass(matches: number, seed: number) {
  console.log(`\n── Glass role (${READER.label}, ${matches} matches; pp vs skip)`);
  const ids = ["bloqueo", "bajada", "contrapared", "vibora"];
  for (const id of ["stone-wall", "faro-kings", "tide-breakers"]) {
    const opp = OPPONENTS_BY_ID[id]!;
    printPicks(`Starter vs ${opp.team.name}`, pickValues(READER, opp, STARTER_DECK, matches, seed, BIG, ids));
    printPicks(`+Bloqueo vs ${opp.team.name}`, pickValues(READER, opp, [...STARTER_DECK, "bloqueo"], matches, seed, BIG, ids));
  }
}

export function roles(matches: number, seed: number, parts: string[]) {
  console.log("\n═══ CARDS AND ROLES ═══");
  const opponents = ["tide-breakers", "stone-wall", "faro-kings"].map((id) => OPPONENTS_BY_ID[id]!);
  if (parts.includes("readiness")) readiness(matches, seed, opponents);
  if (parts.includes("glass")) glass(matches, seed);
  if (parts.includes("context") || parts.includes("career")) {
    const scouting = contexts(matches, seed);
    if (parts.includes("career")) careerRuns(matches, seed, scouting);
  }
}
