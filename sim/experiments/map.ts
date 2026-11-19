/**
 * Tournament map milestone: what each stop is worth (Clinic = add a card,
 * Coach = remove one, Training = upgrade one), and what the map does to whole
 * runs with different travel policies. Everything resolves with the
 * production engine and career code (`runMatch`, `recordResult`, `chooseStop`).
 *
 *   npm run sim:audit -- --parts map --map values --opp stone-wall   (writes sim/.cache/map-values-<opp>.json)
 *   npm run sim:audit -- --parts map --map career                    (reads them)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { OpponentProfile, TournamentDef } from "@/types/game";
import type { CareerState, StopKind } from "@/game";
import { opponentIdOf, chooseStop, createCareer, matchSetup, reachableLanes, recordResult, removable, resolveStop, stopAt, trainable, MAP_COLUMNS } from "@/game";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { CARDS, type CardId } from "@/data/cards/cards";
import { REWARD_POOL, STARTER_DECK } from "@/data/cards/starterDeck";
import { canUpgrade, cardDef, isDeckCardId, upgradedId } from "@/data/cards/upgrades";
import { BIG_MATCH_FORMAT, COSTA_LIMA_DRAW } from "@/data/tournaments/tournaments";
import { PLAN_FOLLOWER, READER, type Strategy } from "../strategies";
import { CURRENT_MODEL } from "../models";
import { runMatch } from "../runner";
import { draftOnly } from "../careerPolicy";

const pad = (s: string, n: number) => s.padEnd(n);
const pct = (x: number) => `${Math.round(x * 100)} %`.padStart(4);
const pp = (x: number) => `${x >= 0 ? "+" : ""}${Math.round(x * 100)}`;
const name = (id: string) => (isDeckCardId(id) ? cardDef(id).name : id);
const IDS = Object.keys(CARDS) as CardId[];
const upgrade = (id: string) => (canUpgrade(id) ? upgradedId(id) : null);

/** pp of match wins vs the starter deck, per card and stop kind, for one opponent. */
export interface StopValues {
  opponent: string;
  matches: number;
  base: number;
  /** Starter deck + card. */
  clinic: Record<string, number>;
  /** Starter deck − one copy (starter cards only). */
  coach: Record<string, number>;
  /** One copy trained: starter cards in the starter deck, other cards as (deck + card+) − (deck + card). */
  training: Record<string, number>;
}

const without = (deck: readonly string[], id: string) => {
  const at = deck.indexOf(id);
  return deck.filter((_, i) => i !== at);
};

export function stopValues(profile: Strategy, opponent: OpponentProfile, matches: number, seed: number): StopValues {
  const win = (deck: readonly string[]) => {
    let w = 0;
    for (let i = 0; i < matches; i++) if (runMatch(profile, opponent, seed + i, CURRENT_MODEL, BIG_MATCH_FORMAT, deck).won) w++;
    return w / matches;
  };
  const base = win(STARTER_DECK);
  const clinic: Record<string, number> = {};
  const coach: Record<string, number> = {};
  const training: Record<string, number> = {};
  const withCard: Record<string, number> = {};
  for (const id of IDS) {
    withCard[id] = win([...STARTER_DECK, id]);
    clinic[id] = withCard[id]! - base;
  }
  for (const id of new Set(STARTER_DECK)) {
    coach[id] = win(without(STARTER_DECK, id)) - base;
    training[id] = win(STARTER_DECK.map((x, i) => (i === STARTER_DECK.indexOf(id) ? upgradedId(id) : x))) - base;
  }
  for (const id of IDS.filter((x) => !STARTER_DECK.includes(x))) training[id] = win([...STARTER_DECK, upgradedId(id)]) - withCard[id]!;
  return { opponent: opponent.id, matches, base, clinic, coach, training };
}

function printValues(v: StopValues) {
  const opp = OPPONENTS_BY_ID[v.opponent]!;
  console.log(`\n── Stop values vs ${opp.team.name} (${READER.label}, ${v.matches} paired matches, 1 set to 4; starter deck ${pct(v.base)}; pp of match wins)`);
  const sorted = (r: Record<string, number>) => Object.entries(r).sort((a, b) => b[1] - a[1]);
  const line = (label: string, r: Record<string, number>) => {
    const rows = sorted(r);
    const mean = rows.reduce((t, [, x]) => t + x, 0) / rows.length;
    console.log(`${pad(label, 10)}best ${pp(rows[0]![1])} · mean ${pp(mean)} · ${rows.map(([id, x]) => `${name(id)} ${pp(x)}`).join(", ")}`);
  };
  line("Clinic", v.clinic);
  line("Coach", v.coach);
  line("Training", v.training);
}

/** Expected value of a Clinic: the best of three distinct random pool cards (or skip), by the table. */
function clinicExpectation(values: Record<string, number>): number {
  let total = 0;
  const trials = 4000;
  let rng = 12345;
  for (let t = 0; t < trials; t++) {
    const left = [...REWARD_POOL];
    let best = 0;
    for (let k = 0; k < 3; k++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      const id = left.splice(rng % left.length, 1)[0]!;
      best = Math.max(best, values[id] ?? 0);
    }
    total += best;
  }
  return total / trials;
}

type Choice = (state: CareerState, next: OpponentProfile) => string | null;

interface MapPolicy {
  label: string;
  /** Pick a lane among the reachable ones. */
  lane: (state: CareerState, next: OpponentProfile, seed: number) => number;
  /** Resolve the pending stop. */
  choose: Choice;
}

/** Best choice for the pending stop by the value table vs the next opponent (skip when nothing helps). */
const bestBy =
  (tables: Map<string, StopValues>): Choice =>
  (state, next) => {
    const v = tables.get(next.id);
    const stop = state.stop;
    if (!v || !stop) return null;
    const best = (ids: string[], table: Record<string, number>, sign = 1) => {
      const ranked = ids.map((id) => [id, sign * (table[id] ?? 0)] as const).sort((a, b) => b[1] - a[1]);
      return ranked[0] && ranked[0][1] > 0 ? ranked[0][0] : null;
    };
    if (stop.kind === "clinic") return best(stop.options, v.clinic);
    // Removing a card you added at a Clinic is worth minus its add value.
    if (stop.kind === "coach") return best(removable(state), { ...Object.fromEntries(Object.entries(v.clinic).map(([k, x]) => [k, -x])), ...v.coach });
    return best(trainable(state, canUpgrade), v.training);
  };

/** Value of taking a stop kind now, by the table (Clinic by its expectation). */
function stopWorth(state: CareerState, kind: StopKind, v: StopValues, clinicEV: number): number {
  if (kind === "clinic") return clinicEV;
  if (kind === "coach") return Math.max(0, ...removable(state).map((id) => v.coach[id] ?? -(v.clinic[id] ?? 0)));
  return Math.max(0, ...trainable(state, canUpgrade).map((id) => v.training[id] ?? 0));
}

const preferring = (kind: StopKind, choose: Choice): MapPolicy => ({
  label: `${kind}s`,
  lane: (state) => {
    const lanes = reachableLanes(state);
    // Prefer the kind now; in the first column, also keep it reachable in the next one.
    const leg = state.map[state.leg!.index]!;
    const col = state.leg!.lanes.length;
    const score = (l: number) =>
      (stopAt(state, l)?.kind === kind ? 2 : 0) +
      (col + 1 < MAP_COLUMNS && leg.columns[col + 1]!.some((s) => s.kind === kind && Math.abs(s.lane - l) <= 1) ? 1 : 0);
    return [...lanes].sort((a, b) => score(b) - score(a))[0]!;
  },
  choose,
});

function policies(tables: Map<string, StopValues>): MapPolicy[] {
  const choose = bestBy(tables);
  const clinicEV = new Map([...tables].map(([id, v]) => [id, clinicExpectation(v.clinic)]));
  return [
    { label: "skip", lane: (s) => reachableLanes(s)[0]!, choose: () => null },
    {
      label: "random",
      lane: (s, _n, seed) => reachableLanes(s)[seed % reachableLanes(s).length]!,
      choose: (s, _n) => {
        const stop = s.stop!;
        const ids = stop.kind === "clinic" ? stop.options : stop.kind === "coach" ? removable(s) : trainable(s, canUpgrade);
        return ids[(s.journal.length * 7 + s.seed) % (ids.length + 1)] ?? null;
      },
    },
    preferring("clinic", choose),
    preferring("coach", choose),
    preferring("training", choose),
    {
      // Plans the whole leg: the pair of stops with the best table value.
      label: "planner",
      lane: (state, next) => {
        const v = tables.get(next.id)!;
        const ev = clinicEV.get(next.id) ?? 0;
        const leg = state.map[state.leg!.index]!;
        const col = state.leg!.lanes.length;
        const worth = (l: number) => stopWorth(state, stopAt(state, l)!.kind, v, ev);
        const after = (l: number) =>
          col + 1 < MAP_COLUMNS ? Math.max(...leg.columns[col + 1]!.filter((s) => Math.abs(s.lane - l) <= 1).map((s) => stopWorth(state, s.kind, v, ev))) : 0;
        return [...reachableLanes(state)].sort((a, b) => worth(b) + after(b) - (worth(a) + after(a)))[0]!;
      },
      choose,
    },
  ];
}

function careerRuns(runs: number, seed: number, tables: Map<string, StopValues>, def: TournamentDef = COSTA_LIMA_DRAW, only?: string[]) {
  const forms = def.rounds.map((r) => r.form ?? 0).join(" / ");
  console.log(`\n── Career runs on the map (${runs} runs per row; rival form by round ${forms}; stops chosen by the measured value tables)`);
  console.log(`${pad("Profile", 18)}${pad("Policy", 11)}${pad("SF", 7)}${pad("Final", 7)}${pad("Champion", 10)}${pad("Deck", 7)}${pad("Stops taken", 30)}Most`);
  const legacy: MapPolicy = { label: "draft only", lane: () => 0, choose: () => null };
  const choose = bestBy(tables);
  for (const profile of [PLAN_FOLLOWER, READER]) {
    for (const policy of [legacy, ...policies(tables)].filter((p) => !only || only.includes(p.label))) {
      const reached = [0, 0, 0];
      const won = [0, 0, 0];
      let champions = 0;
      let deckSize = 0;
      let finishes = 0;
      const kinds = new Map<string, number>();
      const byDraw = new Map<string, { runs: number; champions: number }>();
      const cards = new Map<string, number>();
      for (let i = 0; i < runs; i++) {
        let state = createCareer(def, seed + i, STARTER_DECK);
        for (;;) {
          const round = def.rounds[state.roundIndex];
          const next = round ? OPPONENTS_BY_ID[opponentIdOf(def, state, state.roundIndex)]! : undefined;
          if (next && policy === legacy) state = draftOnly(state, (options) => choose({ ...state, stop: { kind: "clinic", options } }, next));
          while (state.leg && next) {
            state = chooseStop(state, policy.lane(state, next, seed + i + state.journal.length), REWARD_POOL);
            const kind = state.stop!.kind;
            const pick = policy.choose(state, next);
            state = resolveStop(state, pick, upgrade);
            if (pick) {
              kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
              const key = `${kind === "clinic" ? "+" : kind === "coach" ? "−" : "↑"}${name(pick)}`;
              cards.set(key, (cards.get(key) ?? 0) + 1);
            }
          }
          const setup = matchSetup(def, state, OPPONENTS_BY_ID);
          if (!setup) break;
          reached[state.roundIndex]!++;
          if (state.roundIndex === 2) {
            deckSize += state.deck.length;
            finishes++;
          }
          const record = runMatch(profile, setup.opponent, setup.seed, CURRENT_MODEL, setup.tournament.format, setup.deck);
          if (record.won) won[state.roundIndex]!++;
          state = recordResult(def, state, record.won, []);
        }
        if (state.status === "champion") champions++;
        const key = state.draw.slice(0, -1).map((id) => OPPONENTS_BY_ID[id]!.team.name.split(" ")[0]).join("→");
        const d = byDraw.get(key) ?? { runs: 0, champions: 0 };
        byDraw.set(key, { runs: d.runs + 1, champions: d.champions + (state.status === "champion" ? 1 : 0) });
      }
      const rate = (r: number) => (reached[r] ? pct(won[r]! / reached[r]!) : "  – ");
      const taken = ["clinic", "coach", "training"].map((k) => `${k.slice(0, 2)} ${kinds.get(k) ?? 0}`).join(" · ");
      const most = [...cards.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(", ");
      console.log(
        `${pad(profile.label, 18)}${pad(policy.label, 11)}${pad(rate(1), 7)}${pad(rate(2), 7)}${pad(pct(champions / runs), 10)}${pad(finishes ? (deckSize / finishes).toFixed(1) : "–", 7)}${pad(taken, 30)}${most || "–"}`,
      );
      if (byDraw.size > 1)
        console.log(
          `${pad("", 29)}champion by draw: ${[...byDraw.entries()]
            .sort()
            .map(([k, d]) => `${k} ${pct(d.champions / d.runs)} (${d.runs})`)
            .join(" · ")}`,
        );
    }
  }
  console.log("SF/Final = matches won / played in that round. Deck = average deck size going into the final. Stops taken = choices that changed the deck (clinic / coach / training); Most: + added, − removed, ↑ trained.");
}

/** Outside `.out` (emptied by every sim build); not committed. */
const valuesFile = (opp: string) => {
  const dir = new URL("../.cache/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  return new URL(`map-values-${opp}.json`, dir);
};

export function map(matches: number, seed: number, parts: string[], opponents: string[], forms?: string[]) {
  if (parts.includes("values")) {
    for (const id of opponents) {
      const v = stopValues(READER, OPPONENTS_BY_ID[id]!, matches, seed);
      writeFileSync(valuesFile(id), JSON.stringify(v));
      printValues(v);
    }
  }
  if (parts.includes("career")) {
    const tables = new Map<string, StopValues>();
    for (const id of ["tide-breakers", "stone-wall", "brisa-norte", "faro-kings"]) {
      const v = JSON.parse(readFileSync(valuesFile(id), "utf8")) as StopValues;
      tables.set(id, v);
      if (!parts.includes("values")) printValues(v);
    }
    if (!forms) careerRuns(matches, seed, tables);
    // Difficulty sweep: "--forms 0/1/1,0/1/2" = rival form per round; a few policies only.
    for (const f of forms ?? []) {
      const values = f.split("/").map(Number);
      const def = { ...COSTA_LIMA_DRAW, rounds: COSTA_LIMA_DRAW.rounds.map((r, i) => ({ ...r, form: values[i] ?? 0 })) };
      careerRuns(matches, seed, tables, def, ["skip", "draft only", "random", "trainings", "planner"]);
    }
  }
}
